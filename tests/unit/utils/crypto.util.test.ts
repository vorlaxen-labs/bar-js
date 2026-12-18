import { CryptoUtil } from '../../../src/utils/crypto.util';

describe('crypto.util', () => {
  it('generates valid v4-formatted UUIDs', () => {
    const id = CryptoUtil.generateUUID();
    expect(CryptoUtil.isValidUUID(id)).toBe(true);
  });

  it('validates UUID strings', () => {
    expect(CryptoUtil.isValidUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(CryptoUtil.isValidUUID('not-a-uuid')).toBe(false);
  });
});
