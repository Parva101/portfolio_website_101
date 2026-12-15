import {
  AccessToken,
  RoomServiceClient,
  AgentDispatchClient,
} from "livekit-server-sdk";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const lkUrl = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const agentName = process.env.LIVEKIT_AGENT_NAME || "portfolio";

  if (!lkUrl || !apiKey || !apiSecret) {
    res.status(500).json({ error: "Missing LiveKit env vars" });
    return;
  }

  try {
    // Server SDK expects https:// for the API host.
    const host = lkUrl.replace(/^wss:/, "https:");
    const roomName = `portfolio-${Math.random().toString(36).slice(2, 8)}`;

    const roomService = new RoomServiceClient(host, apiKey, apiSecret);
    await roomService.createRoom({ name: roomName, emptyTimeout: 10 * 60 });

    const dispatchClient = new AgentDispatchClient(host, apiKey, apiSecret);
    await dispatchClient.createDispatch(roomName, agentName);

    const token = new AccessToken(apiKey, apiSecret, {
      identity: `web-${Date.now()}`,
    });
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
    });
    const jwt = await token.toJwt();

    res.status(200).json({
      url: lkUrl,
      token: jwt,
      room: roomName,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to start agent call" });
  }
}
