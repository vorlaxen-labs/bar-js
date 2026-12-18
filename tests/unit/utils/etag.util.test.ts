import { computeEtag, etagMatches } from '../../../src/utils/etag.util';

describe('etag.util', () => {
  describe('computeEtag', () => {
    it('returns a quoted 27-char base64url SHA-1 ETag', () => {
      const etag = computeEtag('{"ok":true}');
      expect(etag).toMatch(/^"[A-Za-z0-9_-]{27}"$/);
    });

    it('produces deterministic output for identical payloads', () => {
      expect(computeEtag('hello')).toBe(computeEtag('hello'));
      expect(computeEtag('hello')).not.toBe(computeEtag('world'));
    });
  });

  describe('etagMatches', () => {
    const tag = '"abc123"';

    it('returns false when If-None-Match is missing or blank', () => {
      expect(etagMatches(undefined, tag)).toBe(false);
      expect(etagMatches('   ', tag)).toBe(false);
    });

    it('returns true for wildcard *', () => {
      expect(etagMatches('*', tag)).toBe(true);
    });

    it('matches exact strong ETags and comma-separated lists', () => {
      expect(etagMatches('"abc123"', tag)).toBe(true);
      expect(etagMatches('"other", "abc123"', tag)).toBe(true);
      expect(etagMatches('"other"', tag)).toBe(false);
    });

    it('performs weak comparison by ignoring W/ prefix', () => {
      expect(etagMatches('W/"abc123"', tag)).toBe(true);
      expect(etagMatches('w/"abc123"', tag)).toBe(true);
      expect(etagMatches('"abc123"', 'W/"abc123"')).toBe(true);
    });
  });
});
