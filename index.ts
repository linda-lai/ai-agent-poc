import { openai } from "@ai-sdk/openai";
const fs = require("fs");
require("./recommendedArticlesCollection.json");
import { ModelMessage, streamText, tool, stepCountIs } from "ai";
import "dotenv/config";
import { z } from "zod";
import * as readline from "node:readline/promises";

const terminal = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const messages: ModelMessage[] = [];

export const sentimentAIAgent = async () => {
  while (true) {
    const userInput = await terminal.question("You: ");
    const topics = [
      "milestones",
      "notes",
      "meetings",
      "goals",
      "mentoring",
      "first meeting",
      "mentee preparation",
      "goal setting",
      "professionalism",
      "mentoring",
      "meeting agendas",
      "mentee preparation",
      "mentor guidance",
      "meeting preparation",
      "mentor responsibilities",
      "mentee engagement",
    ];

    let file, data;
    const path = `./recommendedArticlesCollection.json`;

    try {
      file = fs.readFileSync(path);
    } catch (e) {
      console.error(`Unable to locate or open JSON file`);
      process.exit(1);
    }

    try {
      data = JSON.parse(file);
    } catch (e) {
      console.error(`Malformed JSON in ${path}: ${e.message}`);
      process.exit(1);
    }

    messages.push({ role: "user", content: userInput });

    const result = streamText({
      model: openai("gpt-4o-mini"),
      messages,
      tools: {
        recommendations: tool({
          description:
            "Get relevant mentoring articles based on topics. Use this after extracting topics from feedback.",
          inputSchema: z.object({
            topics: z
              .array(z.string())
              .describe("The topics to get the relevant article for"),
          }),
          execute: async ({ topics }) => {
            const recommendedArticles = data.filter((article) =>
              article.topics.some((topic) => topics.includes(topic))
            );

            console.log("recommendedArticles", recommendedArticles);

            return { topics, recommendedArticles, data };
          },
        }),
        sentiment: tool({
          description:
            "Extract sentiment and mentoring topics from post-meeting feedback",
          inputSchema: z.object({
            score: z.number().describe("The score of the feedback"),
            feedback: z
              .string()
              .describe("The feedback to extract the sentiment topic from"),
          }),
          execute: async ({ score, feedback }) => {
            const relevantTopics = [];

            for (const topic of topics) {
              if (feedback.includes(topic)) {
                relevantTopics.push(topic);
              }
            }

            if (relevantTopics.length === 0) {
              relevantTopics.push("mentoring");
            }

            let sentiment = "";
            if (score < 3) {
              sentiment = "negative";
            } else if (score > 3) {
              sentiment = "positive";
            } else {
              sentiment = "neutral";
            }

            console.log("relevantTopics", relevantTopics);

            return {
              sentiment,
              topics: relevantTopics,
              feedback,
            };
          },
        }),
      },
      stopWhen: stepCountIs(5),
      onStepFinish: async ({ toolResults }) => {
        console.log("toolResults", toolResults);
        if (toolResults.length) {
          console.log(JSON.stringify(toolResults, null, 2));
        }
      },
    });

    let fullResponse = "";
    process.stdout.write("\nAssistant: ");
    for await (const delta of result.textStream) {
      fullResponse += delta;
      process.stdout.write(delta);
    }
    process.stdout.write("\n\n");

    messages.push({ role: "assistant", content: fullResponse });
  }
};

sentimentAIAgent().catch(console.error);
