export type HeaderSource = {
  headers?: Record<string, string | string[] | undefined>;
  get?: (header: string) => string | undefined;
};

/**
 * Bir başlığı okur. Önce framework'ün `get()` metodu, sonra ham `headers`
 * sözlüğü denenir. Dizi değerlerinin ilk öğesi kullanılır.
 */
export function readHeader(
  req: HeaderSource | undefined,
  name: string,
): string | undefined {
  if (!req) return undefined;

  const fromGet = req.get?.(name);
  if (fromGet) return fromGet;

  const headers = req.headers;
  if (!headers) return undefined;

  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (direct === undefined) return undefined;

  return Array.isArray(direct) ? direct[0] : direct;
}
