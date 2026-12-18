import crypto from "crypto";

/**
 * Gövde üzerinden güçlü (strong) bir ETag üretir.
 * Algoritma: SHA-1, base64url, 27 karakter (ETag sınırı olan 128-bit toplam
 * içinde kalır).
 */
export function computeEtag(payload: string): string {
  const hash = crypto
    .createHash("sha1")
    .update(payload)
    .digest("base64url")
    .slice(0, 27);
  return `"${hash}"`;
}

/**
 * `If-None-Match` başlığı ile verilen ETag'ın eşleşip eşleşmediğini kontrol
 * eder (RFC 9110 zayıf karşılaştırma: `W/` öneki yok sayılır).
 */
export function etagMatches(
  ifNoneMatch: string | undefined,
  etag: string,
): boolean {
  if (!ifNoneMatch) return false;

  const value = ifNoneMatch.trim();
  if (!value) return false;
  if (value === "*") return true;

  const normalize = (tag: string) => tag.trim().replace(/^W\//i, "");

  const target = normalize(etag);
  return value.split(",").some((candidate) => normalize(candidate) === target);
}
