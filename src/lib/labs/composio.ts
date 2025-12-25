import { Composio } from "@composio/core";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";

type ToolCallResult = {
  content?: Array<
    | { type: "text"; text: string }
    | { type: "json"; json: unknown }
  >;
};

export const LABS_TOOLKITS = ["github"] as const;

export async function createGitHubMcpClient(userId: string) {
  if (!process.env.COMPOSIO_API_KEY) {
    throw new Error("Missing COMPOSIO_API_KEY");
  }

  const composio = new Composio({
    apiKey: process.env.COMPOSIO_API_KEY,
  });

  const session = await composio.experimental.toolRouter.createSession(userId, {
    toolkits: [...LABS_TOOLKITS],
  });

  if (!session.url) {
    throw new Error("Missing MCP session URL from Tool Router");
  }

  const transport = new SSEClientTransport(new URL(session.url));
  const client = new Client({ name: "labs-triage", version: "1.0.0" });
  await client.connect(transport);

  return { client, session };
}

export async function callMcpTool<T>(
  client: Client,
  toolName: string,
  args: Record<string, unknown>,
): Promise<T> {
  const result = (await client.callTool({
    name: toolName,
    arguments: args,
  })) as ToolCallResult;

  const content = result.content ?? [];
  const jsonContent = content.find((item) => item.type === "json");
  if (jsonContent && "json" in jsonContent) {
    return jsonContent.json as T;
  }

  const textContent = content.find((item) => item.type === "text");
  if (textContent && "text" in textContent) {
    try {
      return JSON.parse(textContent.text) as T;
    } catch {
      return textContent.text as T;
    }
  }

  return result as T;
}

export function extractAuthUrl(error: unknown) {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const errorRecord = error as Record<string, unknown>;
  const directAuthUrl =
    (errorRecord.authUrl as string | undefined) ??
    (errorRecord.auth_url as string | undefined);

  if (directAuthUrl) {
    return directAuthUrl;
  }

  const data = errorRecord.data as Record<string, unknown> | undefined;
  const response = errorRecord.response as Record<string, unknown> | undefined;
  const responseData = response?.data as Record<string, unknown> | undefined;

  return (
    (data?.authUrl as string | undefined) ??
    (data?.auth_url as string | undefined) ??
    (responseData?.authUrl as string | undefined) ??
    (responseData?.auth_url as string | undefined)
  );
}
