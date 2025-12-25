# Labs: GitHub Triage Harness

## Overview
This labs-only page demonstrates a Composio Tool Router powered agent that
searches GitHub issues, comments on duplicates, or creates new issues with a
triage label.

## Requirements
- `COMPOSIO_API_KEY` set in your environment.

## Run locally
1. Install dependencies: `npm install`
2. Start the app: `npm run dev`
3. Open `http://localhost:3000/labs/triage`

## Auth flow
- The API creates an ephemeral Tool Router MCP session scoped to the user.
- If GitHub is not connected, the response includes an auth URL.
- Click the URL to connect GitHub, then rerun the triage request.
