import { describe, it, expect, jest } from '@jest/globals';

process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/srl_db';
process.env.JWT_SECRET = 'a_very_long_secure_jwt_secret_key_at_least_32_chars';
process.env.NODE_ENV = 'test';

import { loadAllTablesMeta } from '../src/modules/sync/two-way-sync.engine';

describe('loadAllTablesMeta (batched schema loader)', () => {
  it('returns empty Map without querying when tables list is empty', async () => {
    const query = jest.fn<(...args: any[]) => Promise<any>>();
    const map = await loadAllTablesMeta({ query } as any, []);
    expect(map.size).toBe(0);
    expect(query).not.toHaveBeenCalled();
  });

  it('loads multiple tables in a single query, excludes generated columns, and preserves cursor priority', async () => {
    const query = jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValueOnce({
      rows: [
        { table_name: 'trips', column_name: 'id', udt_name: 'uuid', is_generated: 'NEVER', generation_expression: null },
        { table_name: 'trips', column_name: 'computed', udt_name: 'numeric', is_generated: 'ALWAYS', generation_expression: 'a+b' },
        { table_name: 'trips', column_name: 'created_at', udt_name: 'timestamptz', is_generated: 'NEVER', generation_expression: null },
        { table_name: 'trips', column_name: 'updated_at', udt_name: 'timestamptz', is_generated: 'NEVER', generation_expression: null },
        { table_name: 'audit_events', column_name: 'id', udt_name: 'uuid', is_generated: 'NEVER', generation_expression: null },
        { table_name: 'audit_events', column_name: 'event_at', udt_name: 'timestamptz', is_generated: 'NEVER', generation_expression: null },
      ],
    });

    const map = await loadAllTablesMeta({ query } as any, ['trips', 'audit_events', 'missing_tbl']);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][1]).toEqual([['trips', 'audit_events', 'missing_tbl']]);

    expect(map.has('missing_tbl')).toBe(false);
    expect(map.get('trips')).toEqual({
      columns: [
        { name: 'id', udtName: 'uuid' },
        { name: 'created_at', udtName: 'timestamptz' },
        { name: 'updated_at', udtName: 'timestamptz' },
      ],
      hasUpdatedAt: true,
      cursorCol: 'updated_at',
    });
    expect(map.get('audit_events')).toEqual({
      columns: [
        { name: 'id', udtName: 'uuid' },
        { name: 'event_at', udtName: 'timestamptz' },
      ],
      hasUpdatedAt: false,
      cursorCol: 'event_at',
    });
  });
});
