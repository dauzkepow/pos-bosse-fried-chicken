/**
 * Unit Test: Generator UUID v4 (`src/lib/uuid.ts`).
 * Memastikan UUID yang dihasilkan valid dan unik untuk idempoten transaksi offline.
 */
import { describe, expect, it } from 'vitest';
import { generateUUID } from '@/lib/uuid';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('generateUUID', () => {
  it('menghasilkan format UUID v4 yang valid dan unik', () => {
    const generated = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const id = generateUUID();
      expect(id).toMatch(UUID_V4_REGEX);
      generated.add(id);
    }
    expect(generated.size).toBe(20);
  });
});
