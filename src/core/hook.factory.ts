import { BaRHookEvent, BaRHooksOptions, Logger } from "../interfaces";

type HookFn = (payload: unknown) => void;

const DEFAULT_ALWAYS_SAMPLE: readonly BaRHookEvent[] = ["error"];

/**
 * FNV-1a hash → [0, 1) aralığına normalize eder.
 * Örnekleme kararının `request_id` üzerinden deterministik olmasını sağlar:
 * aynı istek, dağıtık trace boyunca tüm servislerde aynı karara düşer.
 */
function hashToUnit(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 4294967296;
}

export class BaRHooks {
  private hooks: Partial<Record<BaRHookEvent, HookFn[]>> = {};
  private emittingError = false;
  private readonly sampleRate: number;
  private readonly alwaysSample: Set<BaRHookEvent>;

  constructor(
    private readonly logger?: Logger,
    options: BaRHooksOptions = {},
  ) {
    this.sampleRate = Math.min(1, Math.max(0, options.sampleRate ?? 1));
    this.alwaysSample = new Set([
      ...DEFAULT_ALWAYS_SAMPLE,
      ...(options.alwaysSample ?? []),
    ]);
  }

  public on(event: BaRHookEvent, fn: HookFn) {
    if (!this.hooks[event]) this.hooks[event] = [];
    this.hooks[event]!.push(fn);
    return this;
  }

  /** Bir dinleyiciyi kaldırır. Verilmezse olayın tüm dinleyicilerini temizler. */
  public off(event: BaRHookEvent, fn?: HookFn) {
    if (!this.hooks[event]) return this;

    if (!fn) {
      delete this.hooks[event];
      return this;
    }

    this.hooks[event] = this.hooks[event]!.filter((listener) => listener !== fn);
    return this;
  }

  /** Dinleyiciyi bir kez çalıştırıp kendini kaldırır. */
  public once(event: BaRHookEvent, fn: HookFn) {
    const wrapper: HookFn = (payload) => {
      this.off(event, wrapper);
      fn(payload);
    };
    return this.on(event, wrapper);
  }

  public hasListeners(event: BaRHookEvent): boolean {
    return (this.hooks[event]?.length ?? 0) > 0;
  }

  /**
   * Verilen olayın bu istek için örneklenip örneklenmeyeceğini belirler.
   * `requestId` verilirse karar deterministiktir; verilmezse rastgeledir.
   */
  public shouldSample(event: BaRHookEvent, requestId?: string): boolean {
    if (this.alwaysSample.has(event)) return true;
    if (this.sampleRate >= 1) return true;
    if (this.sampleRate <= 0) return false;

    const bucket = requestId ? hashToUnit(requestId) : Math.random();
    return bucket < this.sampleRate;
  }

  public emit(event: BaRHookEvent, payload: unknown) {
    const fns = this.hooks[event];
    if (!fns?.length) return;

    for (const fn of fns) {
      try {
        fn(payload);
      } catch (err) {
        this.logger?.warn?.(`[BaR] Hook "${event}" threw an error`, err);

        if (event === "error" || this.emittingError) {
          console.warn(`[BaR] Hook "${event}" threw an error:`, err);
          continue;
        }

        this.emittingError = true;
        try {
          this.emit("error", { sourceEvent: event, error: err, payload });
        } finally {
          this.emittingError = false;
        }
      }
    }
  }
}
