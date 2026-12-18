import { PaginationLinks } from "../interfaces/IResponse.interface";

/**
 * `PaginationLinks` nesnesinden RFC 8288 `Link` başlık değerini üretir.
 * Sıra: next → prev → first → last. Boş/eksik rel'ler atlanır.
 */
export function buildLinkHeader(links: PaginationLinks): string | undefined {
  const parts: string[] = [];

  const rels: Array<[keyof PaginationLinks, string]> = [
    ["next", "next"],
    ["prev", "prev"],
    ["first", "first"],
    ["last", "last"],
  ];

  for (const [key, rel] of rels) {
    const url = links[key];
    if (typeof url === "string" && url.trim()) {
      parts.push(`<${url.trim()}>; rel="${rel}"`);
    }
  }

  return parts.length > 0 ? parts.join(", ") : undefined;
}

/**
 * Deprecation uyarısı için RFC 8288 `Link` başlığı parçası üretir
 * (`rel="sunset"` / `rel="deprecation"`).
 */
export function buildDeprecationLinks(link?: string): string | undefined {
  if (!link?.trim()) return undefined;
  const url = link.trim();
  const parts = [`<${url}>; rel="sunset"`, `<${url}>; rel="deprecation"`];
  return parts.join(", ");
}
