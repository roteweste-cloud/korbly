import { handleMcpRequest } from './mcp';
import {
  appendItemsToRoom,
  createRoom,
  extractBearerOrQueryToken,
  parseRoomLists,
  saveMergedRoom,
  verifyRoomAccess,
  type AddItemSpec,
} from './sync';
import type { Env, ShoppingList } from './types';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Room-Code',
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path === '/health' && request.method === 'GET') {
      return Response.json({ ok: true, service: 'korbly-sync' }, { headers: CORS_HEADERS });
    }

    // StreamableHTTP Remote MCP Endpunkt
    if (path === '/mcp' && request.method === 'POST') {
      return handleMcpRequest(request, url, env.DB, CORS_HEADERS);
    }

    // Neuen Sync-Raum anlegen
    if (path === '/api/rooms' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as { lists?: ShoppingList[] };
      const initialLists = Array.isArray(body.lists) ? body.lists : [];
      const created = await createRoom(env.DB, initialLists);
      return Response.json(created, { status: 201, headers: CORS_HEADERS });
    }

    // Raum-Sync & Webhook: /api/rooms/:code(/items)
    const roomMatch = path.match(/^\/api\/rooms\/([A-Za-z0-9-]+)(\/items)?$/);
    if (roomMatch) {
      const code = roomMatch[1].toUpperCase();
      const isItemsWebhook = Boolean(roomMatch[2]);
      const token = extractBearerOrQueryToken(request, url);
      const room = await verifyRoomAccess(env.DB, code, token);

      if (!room) {
        return Response.json({ error: 'Unauthorized' }, { status: 401, headers: CORS_HEADERS });
      }

      if (isItemsWebhook && request.method === 'POST') {
        const body = (await request.json()) as {
          items?: AddItemSpec[];
          listName?: string;
        };
        const result = await appendItemsToRoom(
          env.DB,
          room,
          Array.isArray(body.items) ? body.items : [],
          body.listName,
        );
        return Response.json(result, { headers: CORS_HEADERS });
      }

      if (!isItemsWebhook && request.method === 'GET') {
        const sinceVersion = Number(url.searchParams.get('sinceVersion'));
        if (Number.isFinite(sinceVersion) && sinceVersion === room.version) {
          return Response.json(
            { unchanged: true, version: room.version },
            { headers: CORS_HEADERS },
          );
        }
        return Response.json(
          {
            unchanged: false,
            version: room.version,
            lists: parseRoomLists(room),
            updatedAt: room.updated_at,
          },
          { headers: CORS_HEADERS },
        );
      }

      if (!isItemsWebhook && request.method === 'PUT') {
        const body = (await request.json()) as { lists?: ShoppingList[] };
        const incoming = Array.isArray(body.lists) ? body.lists : [];
        const saved = await saveMergedRoom(env.DB, room, incoming);
        return Response.json(saved, { headers: CORS_HEADERS });
      }
    }

    return Response.json({ error: 'Not found' }, { status: 404, headers: CORS_HEADERS });
  },
};
