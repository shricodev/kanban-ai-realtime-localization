import { ResponseBodySchema } from "@/lib/validators/message";
import { NextRequest, NextResponse } from "next/server";

import { openai } from "@ai-sdk/openai";
import { convertToCoreMessages, langchainAdapter, streamText } from "ai";
import {
  generateFallbackDescription,
  getCachedDescription,
  setCachedDescription,
} from "@/lib/ai/task-description";

// Allow streaming responses up to 15 seconds
export const maxDuration = 15;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validatedFields = ResponseBodySchema.safeParse(body);

    if (!validatedFields.success) {
      return NextResponse.json(
        {
          errors: validatedFields.error.flatten().fieldErrors,
        },
        { status: 422 },
      );
    }

    const { messages, language } = validatedFields.data;

    const lastUserMessage = messages.findLast(
      (message) => message.role === "user",
    )?.content;

    if (!lastUserMessage) {
      return NextResponse.json(
        { error: "No user message found" },
        { status: 400 },
      );
    }

    const cachedDescription = getCachedDescription(lastUserMessage, language);

    if (cachedDescription) {
      const cachedStream = new ReadableStream({
        start(controller) {
          controller.enqueue(cachedDescription);
          controller.close();
        },
      });

      return langchainAdapter.toDataStreamResponse(cachedStream);
    }

    if (!process.env.OPENAI_API_KEY) {
      const fallback = generateFallbackDescription(lastUserMessage, language);
      setCachedDescription(lastUserMessage, language, fallback);

      const fallbackStream = new ReadableStream({
        start(controller) {
          controller.enqueue(fallback);
          controller.close();
        },
      });

      return langchainAdapter.toDataStreamResponse(fallbackStream);
    }

    try {
      const response = await streamText({
        model: openai("gpt-3.5-turbo"),
        messages: convertToCoreMessages([
          {
            role: "user",
            content: `Generate a short description for a kanban board task with the title: ${lastUserMessage}.
            Make sure to give the response in plain text and not include any markdown characters.`,
          },
        ]),
      });

      void response.text
        .then((text) => {
          setCachedDescription(lastUserMessage, language, text);
        })
        .catch((error) => {
          console.error("ERROR:", error);
        });

      return response.toDataStreamResponse();
    } catch (error) {
      console.error("ERROR:", error);
      const fallback = generateFallbackDescription(lastUserMessage, language);
      setCachedDescription(lastUserMessage, language, fallback);

      const fallbackStream = new ReadableStream({
        start(controller) {
          controller.enqueue(fallback);
          controller.close();
        },
      });

      return langchainAdapter.toDataStreamResponse(fallbackStream);
    }
  } catch (error) {
    console.error("ERROR:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
