import { describe, expect, it } from 'vitest';
import worker from '../index';
import type { D1DatabaseLike, D1PreparedStatementLike, RoomRow } from '../types';

function createMockD1(): D1DatabaseLike {
  const store = new Map<string, RoomRow>();
  return {
    prepare(query: string): D1PreparedStatementLike {
      let args: unknown[] = [];
      return {
        bind(...values: unknown[]) {
          args = values;
          return this;
        },
        async first<T>() {
          if (query.startsWith('SELECT')) {
            const code = String(args[0]);
            return (store.get(code) as T) ?? null;
          }
          return null;
        },
        async run() {
          if (query.startsWith('INSERT INTO rooms')) {
            const [code, token_hash, version, data_json, updated_at] = args as [
              string,
              string,
              number,
              string,
              number,
            ];
            store.set(code, { code, token_hash, version, data_json, updated_at });
          } else if (query.startsWith('UPDATE rooms')) {
            const [version, data_json, updated_at, code] = args as [
              number,
              string,
              number,
              string,
            ];
            const existing = store.get(code);
            if (existing) {
              store.set(code, { ...existing, version, data_json, updated_at });
            }
          }
          return { success: true };
        },
      };
    },
  };
}

describe('Cloudflare Worker Sync & Remote MCP', () => {
  it('erstellt einen Raum und führt MCP initialize, tools/list, add_items, get_items & check_items aus', async () => {
    const db = createMockD1();
    const env = { DB: db };

    // 1. Raum erstellen
    const createRes = await worker.fetch(
      new Request('https://example.workers.dev/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lists: [
            {
              id: 'l1',
              name: 'Supermarkt',
              icon: '🛒',
              categories: [
                { id: 'produce', name: 'Obst & Gemüse', icon: '🥬', color: '#16a34a', order: 0, updatedAt: 1 },
                { id: 'other', name: 'Sonstiges', icon: '📦', color: '#64748b', order: 1, updatedAt: 1 },
              ],
              items: [],
              recentItems: [],
              updatedAt: 1,
            },
          ],
        }),
      }),
      env,
    );
    expect(createRes.status).toBe(201);
    const { token } = (await createRes.json()) as { code: string; token: string };

    const mcpCall = async (method: string, params?: Record<string, unknown>) => {
      const res = await worker.fetch(
        new Request('https://example.workers.dev/mcp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        }),
        env,
      );
      expect(res.status).toBe(200);
      return (await res.json()) as { result: Record<string, unknown> };
    };

    const init = await mcpCall('initialize');
    expect(init.result.protocolVersion).toBe('2025-03-26');

    const tools = await mcpCall('tools/list');
    expect((tools.result.tools as Array<{ name: string }>).map((t) => t.name)).toEqual([
      'get_lists',
      'get_items',
      'add_items',
      'check_items',
    ]);

    await mcpCall('tools/call', {
      name: 'add_items',
      arguments: {
        items: [
          { name: 'Kartoffeln', quantity: 2, unit: 'kg', category: 'produce' },
          { name: 'Tomaten', quantity: 500, unit: 'g', category: 'produce' },
          { name: 'Milch', quantity: 2, unit: 'L', category: 'produce' },
          { name: 'Milch', quantity: 1, unit: 'L', category: 'produce' },
          { name: 'Tomaten', quantity: 500, unit: 'g', category: 'produce' },
          { name: 'Champignon', quantity: 1, unit: '×', category: 'produce' },
          { name: 'Champignons', quantity: 2, unit: '×', category: 'produce' },
          { name: 'Paprika', quantity: 1, unit: '×', category: 'produce' },
          { name: 'mehrere Paprikas', quantity: 2, unit: '×', category: 'produce' },
        ],
      },
    });

    const getRes = await mcpCall('tools/call', { name: 'get_items', arguments: {} });
    const textPayload = (getRes.result.content as Array<{ text: string }>)[0].text;
    expect(textPayload).toContain('Kartoffeln');
    expect(textPayload).toContain('Tomaten');
    const parsedGet = JSON.parse(textPayload) as {
      items: Array<{ name: string; quantity: number; unit: string }>;
    };
    expect(parsedGet.items.find((i) => i.name === 'Milch')).toMatchObject({
      quantity: 3,
      unit: 'L',
    });
    expect(parsedGet.items.find((i) => i.name === 'Tomaten')).toMatchObject({
      quantity: 1,
      unit: 'kg',
    });
    expect(parsedGet.items.find((i) => /champignon/i.test(i.name))).toMatchObject({
      name: 'Champignons',
      quantity: 3,
      unit: '×',
    });
    expect(parsedGet.items.filter((i) => /paprika/i.test(i.name))).toHaveLength(1);
    expect(parsedGet.items.find((i) => /paprika/i.test(i.name))).toMatchObject({
      name: 'Paprikas',
      quantity: 3,
      unit: '×',
    });

    await mcpCall('tools/call', {
      name: 'check_items',
      arguments: { itemNames: ['Kartoffeln'], checked: true },
    });

    const openOnly = await mcpCall('tools/call', {
      name: 'get_items',
      arguments: { includeChecked: false },
    });
    const openText = (openOnly.result.content as Array<{ text: string }>)[0].text;
    expect(openText).not.toContain('Kartoffeln');
    expect(openText).toContain('Tomaten');
  });
});
