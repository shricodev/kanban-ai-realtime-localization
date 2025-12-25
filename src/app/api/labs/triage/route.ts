/**
 * Labs Triage API Route
 *
 * POST /api/labs/triage
 *
 * Runs the GitHub issue triage agent using Composio Tool Router.
 * This is Labs/Eval code - not part of the main product.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runTriageAgent, TriageResult } from "@/lib/composio/triage-agent";
import { isComposioConfigured } from "@/lib/composio/client";

// Request validation schema
const TriageRequestSchema = z.object({
  repo: z
    .string()
    .min(1, "Repository is required")
    .regex(/^[\w.-]+\/[\w.-]+$/, "Invalid repo format. Expected: owner/repo"),
  title: z.string().min(1, "Issue title is required").max(256, "Title too long"),
  bugReport: z
    .string()
    .min(10, "Bug report must be at least 10 characters")
    .max(10000, "Bug report too long"),
  userId: z.string().min(1, "User ID is required"),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    // Check if Composio is configured
    if (!isComposioConfigured()) {
      return NextResponse.json(
        {
          status: "error",
          error: "COMPOSIO_API_KEY not configured",
          actionLog: ["Server: COMPOSIO_API_KEY environment variable is not set"],
        } satisfies TriageResult,
        { status: 503 }
      );
    }

    // Parse and validate request body
    const body = await req.json();
    const validatedFields = TriageRequestSchema.safeParse(body);

    if (!validatedFields.success) {
      return NextResponse.json(
        {
          status: "error",
          error: "Validation failed",
          actionLog: validatedFields.error.errors.map(
            (e) => `Validation: ${e.path.join(".")} - ${e.message}`
          ),
        } satisfies TriageResult,
        { status: 422 }
      );
    }

    const { repo, title, bugReport, userId } = validatedFields.data;

    // Run the triage agent
    const result = await runTriageAgent({
      repo,
      title,
      bugReport,
      userId,
    });

    // Determine HTTP status based on result
    let httpStatus = 200;
    if (result.status === "error") {
      httpStatus = 500;
    } else if (result.status === "auth_required") {
      httpStatus = 401;
    }

    return NextResponse.json(result, { status: httpStatus });
  } catch (error) {
    console.error("[Labs/Triage API] Error:", error);

    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
        actionLog: [`Server error: ${error}`],
      } satisfies TriageResult,
      { status: 500 }
    );
  }
}

// Health check endpoint
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    service: "labs-triage",
    status: isComposioConfigured() ? "ready" : "unconfigured",
    message: isComposioConfigured()
      ? "Labs Triage API is ready"
      : "COMPOSIO_API_KEY not configured",
  });
}
