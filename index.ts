import { openai } from "@ai-sdk/openai";
import { ModelMessage, streamText, tool, stepCountIs } from "ai";
import "dotenv/config";
import { z } from "zod";
import * as readline from "node:readline/promises";

const terminal = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const messages = [];

export const sentimentAIAgent = async () => {
  while (true) {
    const userInput = await terminal.question("You: ");

    messages.push({ role: "user", content: userInput });

    const result = streamText({
      model: openai("gpt-4o-mini"),
      messages,
      tools: {
        weather: tool({
          description: "Get the weather in a location (fahrenheit)",
          inputSchema: z.object({
            location: z
              .string()
              .describe("The location to get the weather for"),
          }),
          execute: async ({ location }) => {
            const temperature = Math.round(Math.random() * (90 - 32) + 32);
            return {
              location,
              temperature,
            };
          },
        }),
        recommendations: tool({
          description: "Get mentoring articles from HelpHub",
          inputSchema: z.object({
            topic: z
              .string()
              .describe("The topic to get the relevant article for"),
          }),
          execute: async ({ topic }) => {
            return {
              topic,
              articles: [
                {
                  title: "Mentoring Milestones for Mentors & Mentees",
                  url: "https://helphub.mentorloop.com/hc/en-us/articles/4929722234127-Mentoring-Milestones-for-Mentors-Mentees",
                },
                {
                  title: "How to Create Notes",
                  url: "https://helphub.mentorloop.com/hc/en-us/articles/9450677431823-How-to-Create-Notes",
                },
              ],
            };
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
            const topics = ["milestones", "notes", "meetings", "goals"];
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
