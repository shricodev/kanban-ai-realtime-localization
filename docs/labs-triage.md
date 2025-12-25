# Labs: GitHub Issue Triage Agent

This is experimental Labs/Eval code demonstrating **Composio Tool Router** integration for automated GitHub issue triage.

## Overview

The triage agent:
1. Searches a repository for similar open issues based on title and bug report content
2. If a likely duplicate exists: comments on that issue with the new report
3. Otherwise: creates a new issue with a structured body and "triage" label

## Required Environment Variables

```bash
COMPOSIO_API_KEY=your_composio_api_key
```

Get your API key from [Composio Dashboard](https://app.composio.dev).

## How to Run Locally

1. **Set the environment variable:**

   ```bash
   export COMPOSIO_API_KEY=your_api_key_here
   ```

   Or add it to your `.env` file:

   ```
   COMPOSIO_API_KEY=your_api_key_here
   ```

2. **Start the development server:**

   ```bash
   npm run dev
   ```

3. **Open the page:**

   Navigate to [http://localhost:3000/labs/triage](http://localhost:3000/labs/triage)

## Authentication Flow

The agent uses Composio's connected accounts to authenticate with GitHub:

1. **First Run (No GitHub Connected):**
   - Enter your User ID (email), repository, issue title, and bug report
   - Click "Run Triage"
   - The agent will detect GitHub is not connected
   - An auth URL will appear - click "Connect GitHub"
   - Complete OAuth flow in the popup/redirect
   - Return to the page and run triage again

2. **Subsequent Runs (GitHub Connected):**
   - The agent will use your connected GitHub account
   - Searches for duplicates and creates/comments on issues automatically

## API Endpoints

### POST /api/labs/triage

Run the triage agent.

**Request:**
```json
{
  "repo": "owner/repo",
  "title": "Bug title",
  "bugReport": "Detailed bug description...",
  "userId": "user@example.com"
}
```

**Response:**
```json
{
  "status": "created" | "duplicate_found" | "auth_required" | "error",
  "issueUrl": "https://github.com/owner/repo/issues/123",
  "authUrl": "https://...", // Only if status is "auth_required"
  "actionLog": ["Step 1...", "Step 2..."],
  "error": "Error message" // Only if status is "error"
}
```

### GET /api/labs/triage

Health check endpoint.

**Response:**
```json
{
  "service": "labs-triage",
  "status": "ready" | "unconfigured",
  "message": "..."
}
```

## File Structure

```
src/
  app/
    api/labs/triage/
      route.ts          # API route handler
    labs/triage/
      page.tsx          # UI page
  lib/
    composio/
      client.ts         # Composio client singleton
      triage-agent.ts   # Triage agent logic
```

## Notes

- This is **Labs/Eval code** - not part of the main product
- Sessions are ephemeral and user-scoped via the `userId` parameter
- Tool Router is restricted to the GitHub toolkit only
- MCP session URLs are created server-side per run (not stored in browser)
