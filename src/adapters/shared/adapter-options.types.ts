import { BaRHooks } from "../../core/hook.factory";
import { Logger, PayloadBudgetPolicy } from "../../interfaces/IResponse.interface";

export type BarAdapterOptions = {
  withDefaultHeaders?: boolean;
  logger?: Logger;
  hooks?: BaRHooks;
  defaultHeaders?: Record<string, string>;
  requestIdHeaders?: readonly string[];
  environment?: "development" | "production" | "test";
  includeStack?: boolean;
  /** Gövde boyut bütçesi (bayt). Aşıldığında `payload_budget_exceeded` hook'u ateşlenir. */
  maxBodyBytes?: number;
  /** Bütçe aşımı davranışı: `warn` (varsayılan) veya `reject` (413). */
  payloadBudgetPolicy?: PayloadBudgetPolicy;
  /**
   * Yanıt başlıklarına otomatik süre ölçümü ekler (`duration_ms` mevcutsa).
   * - `true` veya `"server-timing"`: `Server-Timing: bar;dur=<ms>`
   * - `"x-response-time"`: `X-Response-Time: <ms>ms`
   * - `"both"`: her iki başlığı da ekler
   */
  timingHeader?: boolean | "server-timing" | "x-response-time" | "both";
};
