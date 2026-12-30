import { describe, it, expect } from 'vitest';
import { lww } from './autoSave';

interface E {
  id: string;
  version?: number;
  updatedAt: number;
  deviceId: string;
  v: number;
}

const mk = (over: Partial<E> & { id: string }): E => ({ updatedAt: 1, deviceId: 'a', v: 0, ...over });

describe('LWW merge determinism', () => {
  it('higher version wins regardless of timestamp', () => {
    const a = mk({ id: 'x', version: 2, updatedAt: 100, v: 1 });
    const b = mk({ id: 'x', version: 1, updatedAt: 999, deviceId: 'z', v: 2 });
    expect(lww(a, b).v).toBe(1);
    expect(lww(b, a).v).toBe(1);
  });

  it('equal versions → later updatedAt wins', () => {
    const a = mk({ id: 'x', version: 1, updatedAt: 100, v: 1 });
    const b = mk({ id: 'x', version: 1, updatedAt: 200, deviceId: 'b', v: 2 });
    expect(lww(a, b).v).toBe(2);
    expect(lww(b, a).v).toBe(2);
  });

  it('full tie → lexicographic deviceId for stability (order-independent)', () => {
    const a = mk({ id: 'x', version: 1, updatedAt: 100, deviceId: 'dev_a', v: 1 });
    const b = mk({ id: 'x', version: 1, updatedAt: 100, deviceId: 'dev_b', v: 2 });
    expect(lww(a, b).deviceId).toBe('dev_b');
    expect(lww(b, a).deviceId).toBe('dev_b');
  });

  it('missing version treated as 1', () => {
    const a = mk({ id: 'x', updatedAt: 100, v: 1 }); // version undefined → 1
    const b = mk({ id: 'x', version: 1, updatedAt: 50, deviceId: 'z', v: 2 });
    expect(lww(a, b).v).toBe(1); // same effective version → a's later timestamp wins
    expect(lww(b, a).v).toBe(1);
  });
});