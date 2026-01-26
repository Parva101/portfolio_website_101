# Deploy Notes (LiveKit Cloud Call Button)

This site uses a serverless API endpoint to start a LiveKit Cloud room and dispatch your agent.

## 1) Environment variables

Copy `.env.example` and set values in your host (Vercel/Render/etc.):

- `LIVEKIT_URL` (wss://your-project.livekit.cloud)
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- `LIVEKIT_AGENT_NAME` (default: `portfolio`)

Do **not** put these in the browser. The API endpoint needs them on the server.

## 2) API route

The call button posts to:

- `POST /api/agentic-call`

This endpoint:

1. Creates a room
2. Dispatches your agent
3. Mints a participant token
4. Returns `{ url, token, room }`

## 3) Hosting tips

### Vercel

- Framework preset: **Other**
- Build: **None**
- Output: **/ (root)**
- Add env vars in the Vercel project settings.

### GitHub Pages

GitHub Pages cannot run serverless APIs. You must host the `/api/agentic-call`
endpoint elsewhere (e.g., Vercel or Render) and update the frontend to call the
full API URL.
