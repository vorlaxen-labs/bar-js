import { estimatePayloadBytes } from '../../../src/utils/payload-size.util';

describe('payload-size.util', () => {
  it('estimates primitive values', () => {
    expect(estimatePayloadBytes(null)).toBe(4);
    expect(estimatePayloadBytes(undefined)).toBe(4);
    expect(estimatePayloadBytes(true)).toBe(4);
    expect(estimatePayloadBytes(false)).toBe(5);
    expect(estimatePayloadBytes(42)).toBe(8);
    expect(estimatePayloadBytes(BigInt(42))).toBe(8);
    expect(estimatePayloadBytes('abc')).toBe(3);
    expect(estimatePayloadBytes('ğüş')).toBe(Buffer.byteLength('ğüş', 'utf8'));
    expect(estimatePayloadBytes(() => {})).toBe(0);
    expect(estimatePayloadBytes(Symbol('s'))).toBe(0);
  });

  it('estimates arrays, objects, Date, and Error', () => {
    expect(estimatePayloadBytes([1, 2])).toBeGreaterThan(2);
    expect(estimatePayloadBytes({ a: 'hello', skip: undefined })).toBeGreaterThan(2);
    expect(estimatePayloadBytes(new Date('2024-01-01T00:00:00.000Z'))).toBe(26);
    expect(estimatePayloadBytes(new Error('boom'))).toBeGreaterThan(4);
  });

  it('handles circular references safely without infinite recursion', () => {
    const obj: Record<string, unknown> = { name: 'loop' };
    obj.self = obj;
    expect(estimatePayloadBytes(obj)).toBeGreaterThan(0);
  });
});
