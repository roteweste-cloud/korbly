import {
  appendItemsToRoom,
  extractBearerOrQueryToken,
  parseRoomLists,
  toggleItemsInRoom,
  verifyRoomAccess,
  type AddItemSpec,
} from './sync';
import type { D1DatabaseLike } from './types';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const MCP_TOOLS = [
  {
    name: 'get_lists',
    description: 'Listet alle aktiven Einkaufslisten im Korbly-Raum mit Artikelanzahl auf.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_items',
    description: 'Liest offene (und optional abgehakte) Artikel einer Einkaufsliste aus.',
    inputSchema: {
      type: 'object',
      properties: {
        listName: {
          type: 'string',
          description: 'Optionaler Listenname (z. B. "Supermarkt"). Standard: erste aktive Liste.',
        },
        includeChecked: {
          type: 'boolean',
          description: 'Wenn true, werden auch bereits abgehakte Artikel zurückgegeben.',
        },
      },
    },
  },
  {
    name: 'add_items',
    description: 'Fügt einen oder mehrere Artikel (z. B. Zutaten aus einem Rezept) zur Einkaufsliste hinzu.',
    inputSchema: {
      type: 'object',
      properties: {
        listName: {
          type: 'string',
          description: 'Optionaler Name der Zielliste.',
        },
        items: {
          type: 'array',
          description: 'Liste der hinzuzufügenden Artikel.',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              quantity: { type: 'number' },
              unit: { type: 'string' },
              category: { type: 'string' },
              note: { type: 'string' },
            },
            required: ['name'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'check_items',
    description: 'Hakt angegebene Artikel auf der Einkaufsliste ab oder holt sie zurück.',
    inputSchema: {
      type: 'object',
      properties: {
        itemNames: {
          type: 'array',
          items: { type: 'string' },
        },
        checked: {
          type: 'boolean',
          description: 'Standard true (abhaken).',
        },
        listName: { type: 'string' },
      },
      required: ['itemNames'],
    },
  },
];

function jsonRpcResult(id: string | number | null | undefined, result: unknown) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    result,
  };
}

function jsonRpcError(id: string | number | null | undefined, code: number, message: string) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: { code, message },
  };
}

export async function handleMcpRequest(
  req: Request,
  url: URL,
  db: D1DatabaseLike,
  corsHeaders: Record<string, string>,
): Promise<Response> {
  const token = extractBearerOrQueryToken(req, url);
  const explicitRoom = req.headers.get('X-Room-Code') || url.searchParams.get('room');
  const inferredRoom = token && token.includes('.') ? token.split('.')[0] : explicitRoom;

  if (!token || !inferredRoom) {
    return Response.json(
      jsonRpcError(null, -32001, 'Missing Bearer token (<ROOMCODE>.<SECRET>).'),
      { status: 401, headers: corsHeaders },
    );
  }

  const room = await verifyRoomAccess(db, inferredRoom, token);
  if (!room) {
    return Response.json(
      jsonRpcError(null, -32001, 'Invalid room code or token.'),
      { status: 401, headers: corsHeaders },
    );
  }

  let body: JsonRpcRequest;
  try {
    body = (await req.json()) as JsonRpcRequest;
  } catch {
    return Response.json(jsonRpcError(null, -32700, 'Parse error'), {
      status: 400,
      headers: corsHeaders,
    });
  }

  if (body.method === 'initialize') {
    return Response.json(
      jsonRpcResult(body.id, {
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'korbly-mcp', version: '1.0.0' },
      }),
      { headers: corsHeaders },
    );
  }

  if (body.method === 'notifications/initialized') {
    return new Response(null, { status: 202, headers: corsHeaders });
  }

  if (body.method === 'ping') {
    return Response.json(jsonRpcResult(body.id, {}), { headers: corsHeaders });
  }

  if (body.method === 'tools/list') {
    return Response.json(jsonRpcResult(body.id, { tools: MCP_TOOLS }), {
      headers: corsHeaders,
    });
  }

  if (body.method === 'tools/call') {
    const toolName = String(body.params?.name ?? '');
    const args = (body.params?.arguments ?? {}) as Record<string, unknown>;

    if (toolName === 'get_lists') {
      const lists = parseRoomLists(room)
        .filter((l) => !l.deletedAt)
        .map((l) => ({
          id: l.id,
          name: l.name,
          openCount: l.items.filter((i) => !i.deletedAt && !i.checked).length,
          checkedCount: l.items.filter((i) => !i.deletedAt && i.checked).length,
        }));
      return Response.json(
        jsonRpcResult(body.id, {
          content: [{ type: 'text', text: JSON.stringify({ lists }, null, 2) }],
        }),
        { headers: corsHeaders },
      );
    }

    if (toolName === 'get_items') {
      const listName = typeof args.listName === 'string' ? args.listName : undefined;
      const includeChecked = Boolean(args.includeChecked);
      const lists = parseRoomLists(room).filter((l) => !l.deletedAt);
      const target =
        (listName
          ? lists.find((l) => l.name.toLowerCase() === listName.trim().toLowerCase())
          : undefined) ?? lists[0];

      if (!target) {
        return Response.json(
          jsonRpcResult(body.id, {
            content: [{ type: 'text', text: 'Keine Einkaufsliste gefunden.' }],
          }),
          { headers: corsHeaders },
        );
      }

      const items = target.items
        .filter((i) => !i.deletedAt && (includeChecked || !i.checked))
        .map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
          categoryId: i.categoryId,
          checked: i.checked,
          note: i.note,
        }));

      return Response.json(
        jsonRpcResult(body.id, {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ list: target.name, items }, null, 2),
            },
          ],
        }),
        { headers: corsHeaders },
      );
    }

    if (toolName === 'add_items') {
      const items = Array.isArray(args.items) ? (args.items as AddItemSpec[]) : [];
      const listName = typeof args.listName === 'string' ? args.listName : undefined;
      const result = await appendItemsToRoom(db, room, items, listName);
      return Response.json(
        jsonRpcResult(body.id, {
          content: [
            {
              type: 'text',
              text: `${result.added} Artikel zur Liste „${result.listName}“ hinzugefügt (Version ${result.version}).`,
            },
          ],
        }),
        { headers: corsHeaders },
      );
    }

    if (toolName === 'check_items') {
      const itemNames = Array.isArray(args.itemNames) ? args.itemNames.map(String) : [];
      const checked = args.checked !== undefined ? Boolean(args.checked) : true;
      const listName = typeof args.listName === 'string' ? args.listName : undefined;
      const result = await toggleItemsInRoom(db, room, itemNames, checked, listName);
      return Response.json(
        jsonRpcResult(body.id, {
          content: [
            {
              type: 'text',
              text: `${result.updated} Artikel aktualisiert (Version ${result.version}).`,
            },
          ],
        }),
        { headers: corsHeaders },
      );
    }

    return Response.json(
      jsonRpcError(body.id, -32601, `Unknown tool: ${toolName}`),
      { status: 404, headers: corsHeaders },
    );
  }

  return Response.json(
    jsonRpcError(body.id, -32601, `Method not found: ${body.method}`),
    { status: 404, headers: corsHeaders },
  );
}
