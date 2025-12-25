import { ResponseBodySchema } from "@/lib/validators/message";
import { NextRequest, NextResponse } from "next/server";

import { openai } from "@ai-sdk/openai";
import { streamText, convertToCoreMessages } from "ai";

import { getDescriptionCache } from "@/lib/ai/description-cache";
import { generateFallbackDescription } from "@/lib/ai/fallback-generator";

// Allow streaming responses up to 15 seconds
export const maxDuration = 15;

/**
 * Checks if OpenAI API key is configured.
 */
function isOpenAIConfigured(): boolean {
  const apiKey = process.env.OPENAI_API_KEY;
  return Boolean(apiKey && apiKey.trim().length > 0 && !apiKey.startsWith("sk-proj-placeholder"));
}

/**
 * Creates a streaming response compatible with Vercel AI SDK's useChat hook.
 * Format follows the AI SDK's data stream protocol.
 */
function createStreamingResponse(text: string, source: "cache" | "fallback"): Response {
  const encoder = new TextEncoder();

  // Create a readable stream that sends the text in AI SDK format
  const stream = new ReadableStream({
    start(controller) {
      // Send the text chunk in AI SDK format (0: prefix for text)
      const textChunk = `0:${JSON.stringify(text)}\n`;
      controller.enqueue(encoder.encode(textChunk));

      // Send metadata about the source
      const metaChunk = `d:${JSON.stringify({ source })}\n`;
      controller.enqueue(encoder.encode(metaChunk));

      // Send finish reason
      const finishChunk = `e:${JSON.stringify({ finishReason: "stop" })}\n`;
      controller.enqueue(encoder.encode(finishChunk));

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Description-Source": source,
    },
  });
}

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

    const { messages } = validatedFields.data;

    const lastUserMessage = messages.findLast(
      (message) => message.role === "user",
    )?.content;

    if (!lastUserMessage) {
      return NextResponse.json(
        { error: "No user message found" },
        { status: 400 },
      );
    }

    // Extract language from request headers or default to "en"
    const language = req.headers.get("Accept-Language")?.split(",")[0]?.split("-")[0] || "en";

    // Check cache first
    const cache = getDescriptionCache();
    const cachedEntry = cache.get(lastUserMessage, language);

    if (cachedEntry) {
      console.log(`[AI Description] Cache hit for: "${lastUserMessage.substring(0, 30)}..."`);
      return createStreamingResponse(cachedEntry.description, "cache");
    }

    // Check if OpenAI is configured
    if (!isOpenAIConfigured()) {
      console.log(`[AI Description] OpenAI not configured, using fallback for: "${lastUserMessage.substring(0, 30)}..."`);
      const fallbackDescription = generateFallbackDescription(lastUserMessage, language);
      cache.set(lastUserMessage, language, fallbackDescription, "fallback");
      return createStreamingResponse(fallbackDescription, "fallback");
    }

    // Try OpenAI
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
        onFinish: ({ text }) => {
          // Cache the AI response after streaming completes
          if (text && text.trim().length > 0) {
            cache.set(lastUserMessage, language, text, "ai");
            console.log(`[AI Description] Cached AI response for: "${lastUserMessage.substring(0, 30)}..."`);
          }
        },
      });

      return response.toDataStreamResponse();
    } catch (openAIError) {
      // OpenAI call failed, use fallback
      console.error("[AI Description] OpenAI call failed:", openAIError);
      console.log(`[AI Description] Using fallback after OpenAI failure for: "${lastUserMessage.substring(0, 30)}..."`);

      const fallbackDescription = generateFallbackDescription(lastUserMessage, language);
      cache.set(lastUserMessage, language, fallbackDescription, "fallback");
      return createStreamingResponse(fallbackDescription, "fallback");
    }
  } catch (error) {
    console.error("ERROR:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
