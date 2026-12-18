import {
  buildDeprecationLinks,
  buildLinkHeader,
} from '../../../src/utils/link.util';

describe('link.util', () => {
  describe('buildLinkHeader', () => {
    it('formats pagination links in RFC 8288 order: next, prev, first, last', () => {
      const header = buildLinkHeader({
        last: 'https://api.example.com?page=10',
        first: 'https://api.example.com?page=1',
        prev: 'https://api.example.com?page=2',
        next: 'https://api.example.com?page=4',
      });

      expect(header).toBe(
        '<https://api.example.com?page=4>; rel="next", ' +
          '<https://api.example.com?page=2>; rel="prev", ' +
          '<https://api.example.com?page=1>; rel="first", ' +
          '<https://api.example.com?page=10>; rel="last"',
      );
    });

    it('skips missing or blank links and returns undefined when empty', () => {
      expect(buildLinkHeader({ next: '  ', prev: undefined })).toBeUndefined();
      expect(buildLinkHeader({ next: ' https://api.example.com?p=2 ' })).toBe(
        '<https://api.example.com?p=2>; rel="next"',
      );
    });
  });

  describe('buildDeprecationLinks', () => {
    it('returns undefined for missing or blank input', () => {
      expect(buildDeprecationLinks()).toBeUndefined();
      expect(buildDeprecationLinks('   ')).toBeUndefined();
    });

    it('builds sunset and deprecation Link parts', () => {
      expect(buildDeprecationLinks(' https://docs.example.com/v2 ')).toBe(
        '<https://docs.example.com/v2>; rel="sunset", <https://docs.example.com/v2>; rel="deprecation"',
      );
    });
  });
});
