import { Client } from "@modelcontextprotocol/sdk/client/index.js";

import {
  callMcpTool,
  createGitHubMcpClient,
  extractAuthUrl,
} from "@/lib/labs/composio";

type TriageRequest = {
  userId: string;
  repo: string;
  title: string;
  report: string;
};

export type TriageResult = {
  status: "created" | "duplicate_found" | "auth_required" | "error";
  issueUrl?: string;
  authUrl?: string;
  log: string[];
};

type GitHubSearchResponse = {
  items?: Array<{
    number: number;
    title?: string;
    html_url?: string;
    url?: string;
  }>;
};

type GitHubIssueResponse = {
  number?: number;
  html_url?: string;
  url?: string;
};

const TRIAGE_LABEL = "triage";

export async function runTriage({
  userId,
  repo,
  title,
  report,
}: TriageRequest): Promise<TriageResult> {
  const log: string[] = ["Starting Labs triage run."];
  let client: Client | undefined;

  try {
    const [owner, repoName] = repo.split("/").map((part) => part.trim());
    if (!owner || !repoName) {
      return {
        status: "error",
        log: [...log, "Repo must be in the form owner/repo."],
      };
    }

    log.push("Creating Tool Router session for GitHub tools.");
    const clientResult = await createGitHubMcpClient(userId);
    client = clientResult.client;

    log.push("Searching for similar open issues.");
    const query = buildSearchQuery(owner, repoName, title, report);
    const search = await callMcpTool<GitHubSearchResponse>(
      client,
      "github_search_issues",
      {
        query,
        per_page: 5,
      },
    );

    const duplicate = search.items?.[0];
    if (duplicate?.number) {
      log.push(
        `Found potential duplicate issue #${duplicate.number}. Posting report comment.`,
      );

      await callMcpTool(client, "github_create_issue_comment", {
        owner,
        repo: repoName,
        issue_number: duplicate.number,
        body: buildDuplicateComment(title, report),
      });

      return {
        status: "duplicate_found",
        issueUrl: duplicate.html_url ?? duplicate.url,
        log: [...log, "Comment posted on duplicate issue."],
      };
    }

    log.push("No duplicates found. Creating new issue.");
    const cleanTitle = cleanIssueTitle(title);

    const createdIssue = await callMcpTool<GitHubIssueResponse>(
      client,
      "github_create_issue",
      {
        owner,
        repo: repoName,
        title: cleanTitle,
        body: buildIssueBody(repo, title, report),
      },
    );

    const issueNumber = createdIssue.number;

    if (issueNumber) {
      await ensureLabelExists(client, owner, repoName);
      await callMcpTool(client, "github_add_labels_to_issue", {
        owner,
        repo: repoName,
        issue_number: issueNumber,
        labels: [TRIAGE_LABEL],
      });
      log.push("Added triage label to new issue.");
    } else {
      log.push("Created issue but could not resolve issue number.");
    }

    return {
      status: "created",
      issueUrl: createdIssue.html_url ?? createdIssue.url,
      log: [...log, "Issue created successfully."],
    };
  } catch (error) {
    const authUrl = extractAuthUrl(error);
    if (authUrl) {
      return {
        status: "auth_required",
        authUrl,
        log: [...log, "GitHub authentication required."],
      };
    }

    const message =
      error instanceof Error ? error.message : "Unexpected error";
    return {
      status: "error",
      log: [...log, `Triage failed: ${message}`],
    };
  } finally {
    if (client?.close) {
      await client.close();
    }
  }
}

function buildSearchQuery(
  owner: string,
  repoName: string,
  title: string,
  report: string,
) {
  const titleSnippet = title.replace(/\s+/g, " ").trim();
  const reportSnippet = report.replace(/\s+/g, " ").slice(0, 180).trim();
  return `repo:${owner}/${repoName} is:issue is:open ${titleSnippet} ${reportSnippet}`.trim();
}

function cleanIssueTitle(title: string) {
  return title.replace(/\s+/g, " ").trim();
}

function buildIssueBody(repo: string, title: string, report: string) {
  return [
    "## Summary",
    title.trim(),
    "",
    "## Report",
    report.trim(),
    "",
    "## Source",
    `- Repo: ${repo}`,
    "- Submitted via Labs triage harness",
  ].join("\n");
}

function buildDuplicateComment(title: string, report: string) {
  return [
    "New report submitted via Labs triage harness:",
    "",
    `**Title**: ${title.trim()}`,
    "",
    report.trim(),
  ].join("\n");
}

async function ensureLabelExists(
  client: Client,
  owner: string,
  repoName: string,
) {
  try {
    await callMcpTool(client, "github_create_label", {
      owner,
      repo: repoName,
      name: TRIAGE_LABEL,
      color: "1d76db",
      description: "Created by Labs triage harness",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.toLowerCase().includes("already exists")) {
      throw error;
    }
  }
}
