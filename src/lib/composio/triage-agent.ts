/**
 * GitHub Issue Triage Agent using Composio Tool Router.
 * Labs/Eval code - not part of main product.
 *
 * This agent:
 * 1. Creates a Tool Router session for the user
 * 2. Searches for similar open issues in a repo
 * 3. If duplicate found: comments on it with the new report
 * 4. Otherwise: creates a new issue with "triage" label
 */

import { getComposioClient, isComposioConfigured } from "./client";

export interface TriageInput {
  repo: string; // format: "owner/repo"
  title: string;
  bugReport: string;
  userId: string;
}

export interface TriageResult {
  status:
    | "searching"
    | "auth_required"
    | "duplicate_found"
    | "created"
    | "error";
  issueUrl?: string;
  authUrl?: string;
  actionLog: string[];
  error?: string;
}

interface GitHubIssue {
  number: number;
  title: string;
  html_url: string;
  body?: string;
  state: string;
}

/**
 * Calculates similarity between two strings using simple word overlap.
 */
function calculateSimilarity(str1: string, str2: string): number {
  const words1 = new Set(str1.toLowerCase().split(/\s+/).filter(Boolean));
  const words2 = new Set(str2.toLowerCase().split(/\s+/).filter(Boolean));

  if (words1.size === 0 || words2.size === 0) return 0;

  const intersection = new Set([...words1].filter((w) => words2.has(w)));
  const union = new Set([...words1, ...words2]);

  return intersection.size / union.size;
}

/**
 * Runs the GitHub issue triage agent using Tool Router.
 */
export async function runTriageAgent(
  input: TriageInput,
): Promise<TriageResult> {
  const actionLog: string[] = [];
  const [owner, repo] = input.repo.split("/");

  if (!owner || !repo) {
    return {
      status: "error",
      actionLog: ["Invalid repo format. Expected: owner/repo"],
      error: "Invalid repo format",
    };
  }

  if (!isComposioConfigured()) {
    return {
      status: "error",
      actionLog: ["COMPOSIO_API_KEY not configured"],
      error: "COMPOSIO_API_KEY not configured",
    };
  }

  try {
    const composio = getComposioClient();
    actionLog.push(`[Labs/Triage] Starting triage for ${input.repo}`);

    // Create a Tool Router session with GitHub toolkit only
    actionLog.push("[Labs/Triage] Creating Tool Router session...");

    const callbackUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/labs/triage?connected=true`;

    const session = await composio.toolRouter.create(input.userId, {
      toolkits: { enable: ["github"] },
      manageConnections: {
        enable: true,
        callbackUrl,
      },
    });

    const sessionId = session.sessionId;
    actionLog.push(`[Labs/Triage] Session created: ${sessionId}`);

    // Check if GitHub is connected
    actionLog.push("[Labs/Triage] Checking GitHub connection...");

    const toolkitsResult = await session.toolkits({
      toolkits: ["github"],
    });

    const githubToolkit = toolkitsResult.items?.[0];
    const isConnected = githubToolkit?.connection?.isActive === true;

    if (!isConnected) {
      actionLog.push(
        "[Labs/Triage] GitHub not connected, generating auth link...",
      );

      // Get auth link for GitHub
      const authResult = await session.authorize("github", {
        callbackUrl,
      });

      actionLog.push("[Labs/Triage] Auth URL generated");

      return {
        status: "auth_required",
        authUrl: authResult.redirectUrl ?? undefined,
        actionLog,
      };
    }

    actionLog.push(
      `[Labs/Triage] GitHub connected (account: ${githubToolkit.connection?.connectedAccount?.id || "default"})`,
    );

    // Step 1: Search for similar issues
    actionLog.push("[Labs/Triage] Searching for similar open issues...");

    let existingIssues: GitHubIssue[] = [];

    try {
      const searchResult = await composio.tools.execute(
        "GITHUB_SEARCH_ISSUES_AND_PULL_REQUESTS",
        {
          userId: input.userId,
          arguments: {
            q: `repo:${owner}/${repo} is:issue is:open ${input.title}`,
          },
          dangerouslySkipVersionCheck: true,
        },
      );

      if (
        searchResult.data &&
        typeof searchResult.data === "object" &&
        "items" in searchResult.data
      ) {
        existingIssues = (searchResult.data as { items: GitHubIssue[] }).items;
      }

      actionLog.push(
        `[Labs/Triage] Found ${existingIssues.length} potential matches`,
      );
    } catch (searchError) {
      actionLog.push(
        `[Labs/Triage] Search failed, proceeding to create: ${searchError}`,
      );
    }

    // Step 2: Check for duplicates
    const SIMILARITY_THRESHOLD = 0.4;
    let duplicateIssue: GitHubIssue | null = null;

    for (const issue of existingIssues) {
      const titleSimilarity = calculateSimilarity(input.title, issue.title);
      const bodySimilarity = issue.body
        ? calculateSimilarity(input.bugReport, issue.body)
        : 0;
      const maxSimilarity = Math.max(titleSimilarity, bodySimilarity);

      if (maxSimilarity >= SIMILARITY_THRESHOLD) {
        duplicateIssue = issue;
        actionLog.push(
          `[Labs/Triage] Potential duplicate found: #${issue.number} (${(maxSimilarity * 100).toFixed(0)}% similar)`,
        );
        break;
      }
    }

    if (duplicateIssue) {
      // Step 3a: Comment on existing issue
      actionLog.push(
        `[Labs/Triage] Adding comment to issue #${duplicateIssue.number}...`,
      );

      const commentBody = `## Additional Bug Report

**Title:** ${input.title}

**Description:**
${input.bugReport}

---
*This comment was added by the Labs Triage Agent after detecting this as a potential duplicate.*`;

      try {
        await composio.tools.execute("GITHUB_CREATE_AN_ISSUE_COMMENT", {
          userId: input.userId,
          arguments: {
            owner,
            repo,
            issue_number: duplicateIssue.number,
            body: commentBody,
          },
          dangerouslySkipVersionCheck: true,
        });

        actionLog.push(
          `[Labs/Triage] Comment added to issue #${duplicateIssue.number}`,
        );
      } catch (commentError) {
        actionLog.push(`[Labs/Triage] Failed to add comment: ${commentError}`);
      }

      return {
        status: "duplicate_found",
        issueUrl: duplicateIssue.html_url,
        actionLog,
      };
    }

    // Step 3b: Create new issue
    actionLog.push("[Labs/Triage] No duplicate found, creating new issue...");

    const issueBody = `## Bug Report

${input.bugReport}

---
*This issue was created by the Labs Triage Agent.*`;

    try {
      const createResult = await composio.tools.execute(
        "GITHUB_CREATE_AN_ISSUE",
        {
          userId: input.userId,
          arguments: {
            owner,
            repo,
            title: input.title,
            body: issueBody,
            labels: ["triage"],
          },
          dangerouslySkipVersionCheck: true,
        },
      );

      const createdIssue = createResult.data as {
        html_url?: string;
        number?: number;
      };

      actionLog.push(
        `[Labs/Triage] Issue created: #${createdIssue.number || "unknown"}`,
      );

      // Try to ensure "triage" label exists (best effort)
      try {
        await composio.tools.execute("GITHUB_CREATE_A_LABEL", {
          userId: input.userId,
          arguments: {
            owner,
            repo,
            name: "triage",
            color: "d4c5f9",
            description: "Needs triage",
          },
          dangerouslySkipVersionCheck: true,
        });
        actionLog.push("[Labs/Triage] Ensured 'triage' label exists");
      } catch {
        // Label might already exist, that's fine
        actionLog.push("[Labs/Triage] Label creation skipped (may exist)");
      }

      return {
        status: "created",
        issueUrl:
          createdIssue.html_url || `https://github.com/${owner}/${repo}/issues`,
        actionLog,
      };
    } catch (createError) {
      actionLog.push(`[Labs/Triage] Failed to create issue: ${createError}`);
      return {
        status: "error",
        actionLog,
        error: `Failed to create issue: ${createError}`,
      };
    }
  } catch (error) {
    actionLog.push(`[Labs/Triage] Unexpected error: ${error}`);
    return {
      status: "error",
      actionLog,
      error: `Unexpected error: ${error}`,
    };
  }
}
