# BaR Roadmap

BaR'nin felsefesi: **framework-agnostik çekirdek**, **sıfır runtime dependency**, **tutarlı zarf**, **senkron `build()`**, **dispatcher/hook ayrımı**. Aşağıdaki maddelerin hepsi bu felsefeyi korur; hiçbiri çekirdeğe runtime bağımlılığı sokmaz.

Ölçek hedefi: **10M kullanıcılı bir backend'de** kullanılabilirlik — gözlemlenebilirlik, HTTP standart uyumu, ölçülmüş performans, geriye dönük uyumlu API.

Sürümler semantic-release tarafından commit mesajlarından türetilir. Aşamalar aşağıdaki sürüm aralıklarına hedeflenir.

---

## v1.1 — Ölçüm ve HTTP standartları (breaking change yok)

### Aşama 1 — Ölçüm ve gözlemlenebilirlik

- [ ] **`metadata.duration_ms`** — `BaRContext.start_time` zaten üretiliyor ama kullanılmıyor. `build()` anında `Date.now() - start_time` hesaplanıp zarfın `metadata` alanına yazılacak. p99 gecikme takibi için temel.
- [ ] **Deterministik hook sampling** — `BaRHooks`, `sampleRate` (0..1) ve "her zaman örnekle" olay listesi ile donatılacak. Örnekleme kararı `request_id` hash'inden türetilecek: **aynı istek dağıtık bir trace boyunca tüm servislerde aynı karara düşer.** `error` olayı her zaman örneklenir.
- [ ] **Örneklenmeyen olaylarda `structuredClone` atlanması** — 10M kullanıcıda her istekteki clone GC baskısıdır; örneklenmeyen olaylarda payload kopyalanmaz.
- [ ] **Payload boyut bütçesi** — `maxBodyBytes` seçeneği: zarf boyutu bütçeyi aşarsa `payload_budget_exceeded` hook'u ateşlenir (davranış: `warn` | `reject`).
- [ ] **Degraded / partial zarf** — `as.partial(data, error)`: kısmi başarı durumu. `success: false` + veri + hata birlikte.

### Aşama 2 — HTTP standartlarına uyum

- [ ] **RFC 9457 Problem Details** — `as.problem()` → `application/problem+json`. Zarfın alternatifi olan "problem mode" gövdesi; `metadata` korunur.
- [ ] **RFC 8594 Deprecation / Sunset** — `deprecate({ sunset, link, note })` → `Deprecation`, `Sunset`, `Link: rel="sunset"` başlıkları. API sürümleme için.
- [ ] **ETag / If-None-Match → 304** — `withEtag()` gövde üzerinden güçlü ETag üretir; isteğin `If-None-Match` başlığı eşleşirse 304 + gövdesiz yanıt.
- [ ] **Retry-After & RateLimit başlıkları** — `retryAfter()`, `rateLimit()`; `RateLimit-Limit` / `RateLimit-Remaining` / `RateLimit-Reset` (RFC 9331) + eski `X-RateLimit-*` uyumu.
- [ ] **`Link` başlığı ile sayfalama** — `paginate()` seçeneklerinden `Link: rel="next"/"prev"` üretimi.

## v1.2 — Sıcak yol performansı

### Aşama 3 — Performans

- [ ] **Tek zaman damgası** — `build()` gövde `timestamp` ile `metadata.server_time` için şu an iki ayrı `Date` üretiyor; tek `Date`/`toISOString()` paylaşımı.
- [ ] **Sıcak yol ayarları** — `MetadataFactory` zincirleme spread'lerinin azaltılması, sabit default mesajların dondurulması, seçenek nesnesinin bir kez dondurulması.
- [ ] **Ölçüm altyapısı** — bağımlılıksız yük üreteci (`bench/`) ile bare-http / Express / Fastify karşılaştırması; CI'da regresyon eşiği.

## v2.0 — Ekosistem ve şema

### Aşama 4 — Ekonom

- [ ] **Hono adapter'ı** — edge/serverless için; aynı dispatcher deseni, sıfır runtime bağımlılığı.
- [ ] **Bare `node:http` adapter'ı** — framework'süz kullanım; çekirdeğin framework-agnostikliğinin kanıtı.
- [ ] **Standart hata kodu kataloğu** — `ERROR_CATALOG`: makine-okunur kod → HTTP durum → insan-okunur açıklama; docs'ta tam tablo.
- [ ] **Degraded zarf tip birliği** — `IResponse` union'ının `success: false` koluna `data` eklenir (breaking; v2.0'da).

## v2.1 — Geliştirici deneyimi

### Aşama 5 — DX ve güven

- [ ] **Test yardımcıları** — `createMockDispatcher()` (kayıt tutan dispatcher) ve zarf eşleştiricileri; `@vorlaxen-labs/bar-js/testing` subpath'i.
- [ ] **`as.*` kapsama** — eksik durum yardımcıları: redirect ailesi, `notModified`, `resetContent`, `methodNotAllowed`, `gone`, `payloadTooLarge`, `unsupportedMediaType`, `notImplemented`, `badGateway`.

---

## İlkeler

1. **Sıfır runtime dependency** korunur; yeni bağımlılıklar yalnızca `devDependencies` veya opsiyonel `peerDependencies` olur.
2. **Çekirdek framework bilmez.** Yeni yetenekler `src/core` içinde yaşar; adapter'lar yalnızca taşır.
3. **Geriye dönük uyum.** v1.x sürümlerinde mevcut imzalar değişmez; yeni yetenekler additive'dir. Breaking change'ler v2.0'tadır ve `feat!:` ile işaretlenir.
4. **Ölç, sonra iddia et.** "10M kullanıcıya uygun" iddiası benchmark çıktısıyla desteklenir.
5. **Her özellik testle gelir.** Adapter-parity testleri yeni yetenekler için de genişletilir.
