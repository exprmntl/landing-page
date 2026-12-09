import { randomUUID } from "node:crypto";
import { AccessToken, RoomServiceClient, ServerError, TrackSource, TrackType } from "livekit-server-sdk";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

// This endpoint issues one short-lived, subscribe-only ticket per visitor.
// The private controls on the mini create and delete the room.
export async function POST() {
  const url = process.env.SET_RELAY_LIVEKIT_URL;
  const key = process.env.SET_RELAY_LIVEKIT_API_KEY;
  const secret = process.env.SET_RELAY_LIVEKIT_API_SECRET;
  const offline = () => Response.json({ live: false }, { headers });
  if (!url || !key || !secret) return offline();
  try {
    const service = new RoomServiceClient(url.replace(/^ws/, "http"), key, secret, { requestTimeout: 4 });
    const rooms = await service.listRooms();
    for (const room of rooms) {
      if (!/^set-relay-public-[a-f0-9]{32}$/.test(room.name)) continue;
      const { expiresAt } = JSON.parse(room.metadata || "{}");
      if (!Number.isSafeInteger(expiresAt) || expiresAt <= Date.now()) continue;
      // Cloud can briefly list a room that the mini has already closed.
      const participants = await service.listParticipants(room.name).catch(error => {
        if (error instanceof ServerError && (error.code === "not_found" || error.status === 404)) return [];
        throw error;
      });
      if (!participants.some(p => p.identity === "set-relay-camera" && p.tracks.some(t =>
        t.type === TrackType.VIDEO && t.source === TrackSource.CAMERA && !t.muted))) continue;
      const token = new AccessToken(key, secret, { identity: "viewer-" + randomUUID(), ttl: 30 });
      token.addGrant({ room: room.name, roomJoin: true, canSubscribe: true,
        canPublish: false, canPublishData: false, canUpdateOwnMetadata: false });
      return Response.json({ live: true, url, token: await token.toJwt(), expiresAt }, { headers });
    }
    return offline();
  } catch {
    return Response.json({ live: false }, { status: 503, headers });
  }
}
