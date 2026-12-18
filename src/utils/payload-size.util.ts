/**
 * Gövdenin yaklaşık bayt boyutunu hesaplar.
 *
 * `JSON.stringify` yapmaz (string tahsisi yapmaz); bu yüzden bütçe kontrolü
 * sıcak yolda ikinci bir serileştirmeye yol açmaz. Döngüsel referanslara
 * karşı `WeakSet` ile korunur.
 */
export function estimatePayloadBytes(value: unknown): number {
  const seen = new WeakSet<object>();

  const walk = (node: unknown): number => {
    if (node === null || node === undefined) return 4;

    switch (typeof node) {
      case "boolean":
        return node ? 4 : 5;
      case "number":
        return 8;
      case "bigint":
        return 8;
      case "string":
        return Buffer.byteLength(node, "utf8");
      case "function":
      case "symbol":
        return 0;
      default:
        break;
    }

    const obj = node as object;
    if (seen.has(obj)) return 0;
    seen.add(obj);

    if (Array.isArray(obj)) {
      let total = 2; // []
      for (const item of obj) total += walk(item) + 1; // + virgül
      return total;
    }

    if (obj instanceof Date) return 26; // "2024-01-01T00:00:00.000Z"
    if (obj instanceof Error) {
      return walk(obj.message) + walk(obj.name) + walk(obj.stack ?? "");
    }

    let total = 2; // {}
    let count = 0;
    for (const [key, item] of Object.entries(obj as Record<string, unknown>)) {
      if (item === undefined) continue;
      if (count > 0) total += 1; // virgül
      total += Buffer.byteLength(key, "utf8") + 3 + walk(item); // ": " + değer
      count += 1;
    }
    return total;
  };

  return walk(value);
}
