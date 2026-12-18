import { readHeader } from '../../../src/utils/header.util';

describe('header.util', () => {
  it('returns undefined when req is undefined', () => {
    expect(readHeader(undefined, 'x-request-id')).toBeUndefined();
  });

  it('prefers req.get() when available', () => {
    const req = {
      get: (name: string) => (name === 'x-request-id' ? 'from-get' : undefined),
      headers: { 'x-request-id': 'from-headers' },
    };
    expect(readHeader(req, 'x-request-id')).toBe('from-get');
  });

  it('falls back to headers object with exact or lowercase key', () => {
    expect(
      readHeader({ headers: { 'X-Custom': 'exact' } }, 'X-Custom'),
    ).toBe('exact');
    expect(
      readHeader({ headers: { 'x-custom': 'lower' } }, 'X-Custom'),
    ).toBe('lower');
  });

  it('returns first element when header value is an array', () => {
    expect(
      readHeader({ headers: { 'x-multi': ['first', 'second'] } }, 'x-multi'),
    ).toBe('first');
  });

  it('returns undefined when headers object is missing or key is absent', () => {
    expect(readHeader({}, 'x-missing')).toBeUndefined();
    expect(readHeader({ headers: {} }, 'x-missing')).toBeUndefined();
  });
});
