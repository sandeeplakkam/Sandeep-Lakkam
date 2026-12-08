import { WebSocket } from 'ws';

export interface LiveAdminActivityEvent {
  id: number;
  category: string;
  eventType: string;
  actorUid: string | null;
  actorEmail: string | null;
  actorName: string;
  actorRole: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

const authenticatedAdminSockets = new Set<WebSocket>();

export function registerAdminSocket(ws: WebSocket): void {
  authenticatedAdminSockets.add(ws);
}

export function unregisterAdminSocket(ws: WebSocket): void {
  authenticatedAdminSockets.delete(ws);
}

export function broadcastAdminActivity(event: LiveAdminActivityEvent): void {
  if (authenticatedAdminSockets.size === 0) return;
  const payload = JSON.stringify({
    type: 'activity:recorded',
    event,
  });
  for (const client of authenticatedAdminSockets) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(payload);
      } catch {
        authenticatedAdminSockets.delete(client);
      }
    } else if (client.readyState !== WebSocket.CONNECTING) {
      authenticatedAdminSockets.delete(client);
    }
  }
}
