/**
 * Composio client singleton for Tool Router integration.
 * Labs/Eval code - not part of main product.
 */

import { Composio } from "@composio/core";

let composioClient: Composio | null = null;

/**
 * Checks if Composio API key is configured.
 */
export function isComposioConfigured(): boolean {
  const apiKey = process.env.COMPOSIO_API_KEY;
  return Boolean(apiKey && apiKey.trim().length > 0);
}

/**
 * Gets the Composio client singleton.
 * Throws if API key is not configured.
 */
export function getComposioClient(): Composio {
  if (!isComposioConfigured()) {
    throw new Error(
      "COMPOSIO_API_KEY is not configured. Please set it in your environment variables."
    );
  }

  if (!composioClient) {
    composioClient = new Composio({
      apiKey: process.env.COMPOSIO_API_KEY,
    });
  }

  return composioClient;
}
