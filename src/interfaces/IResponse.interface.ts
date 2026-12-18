import { BaRHooks } from "../core";

export type IMetadata<TExtra = unknown> = {
  request_id: string;
  server_time: string;
  status_code: number;
  /**
   * Request başlangıcından gövde üretimine kadar geçen süre (ms).
   * Yalnızca bağlam (`BaRContext`) mevcutsa eklenir.
   */
  duration_ms?: number;
} & (TExtra extends object ? TExtra : {});

type SuccessResponse<T> = {
  success: true;
  message: string;
  data: T;
};

export type ErrorDetail = {
  field?: string;
  message: string;
  code?: string;
};

export type ResponseError = {
  code: string;
  message: string;
  details?: ErrorDetail[];
};

/**
 * Kısmi başarı durumu: istek işlendi ama bir alt sistem başarısız oldu.
 * `success: false` olmasına rağmen `data` doludur.
 */
type DegradedResponse<T> = {
  success: false;
  message: string;
  data: T;
  error: ResponseError;
};

type ErrorResponse = {
  success: false;
  data: null;
  error: ResponseError;
};

/**
 * RFC 9457 (Problem Details for HTTP APIs) gövdesi.
 * Bilinmeyen alanlar extension member olarak serbest bırakılmıştır.
 */
export type ProblemDetails = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: ErrorDetail[];
} & Record<string, unknown>;

export type IResponse<T = unknown, M = unknown> =
  | (SuccessResponse<T> & {
      timestamp: string;
      metadata: IMetadata<M>;
    })
  | (ErrorResponse & {
      timestamp: string;
      metadata: IMetadata<M>;
    })
  | (DegradedResponse<T> & {
      timestamp: string;
      metadata: IMetadata<M>;
    });

export type HeaderValue = string | number | readonly string[];
export type Environment = 'development' | 'production' | 'test';

export interface Logger {
  info(message: string, meta?: unknown): void;
  warn(message: string, meta?: unknown): void;
  error(message: string, meta?: unknown): void;
  debug?(message: string, meta?: unknown): void;
}

export interface QueuedCookie {
  name: string;
  value: string;
  options?: Record<string, unknown>;
}

export interface OffsetPaginationMeta {
  strategy: "offset";
  total: number;
  page: number;
  limit: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface CursorPaginationMeta {
  strategy: "cursor";
  limit: number;
  next_cursor: string | null;
  prev_cursor: string | null;
  has_next: boolean;
  has_prev: boolean;
}

export type PaginationMeta = OffsetPaginationMeta | CursorPaginationMeta;

export type OffsetPaginationOptions = {
  strategy: "offset";
  total: number;
  page: number;
  limit: number;
  /**
   * `Link` başlığı için mutlak ya da kök-relative sayfa URL'leri.
   */
  links?: PaginationLinks;
};

export type CursorPaginationOptions = {
  strategy: "cursor";
  limit: number;
  next_cursor?: string | null;
  prev_cursor?: string | null;
  has_next?: boolean;
  has_prev?: boolean;
  /**
   * `Link` başlığı için mutlak ya da kök-relative cursor URL'leri.
   */
  links?: PaginationLinks;
};

export type PaginationLinks = {
  next?: string | null;
  prev?: string | null;
  first?: string | null;
  last?: string | null;
};

export type PaginateOptions = OffsetPaginationOptions | CursorPaginationOptions;

export type BaRHookEvent =
  | 'before_build'
  | 'after_build'
  | 'before_dispatch'
  | 'after_dispatch'
  | 'error'
  | 'payload_budget_exceeded';

/**
 * Hook örnekleme politikası.
 *
 * - `sampleRate`: 0..1 arası olasılık. Karar `request_id` üzerinden
 *   deterministik olarak verilir; böylece dağıtık bir trace boyunca
 *   tüm servisler aynı karara düşer.
 * - `alwaysSample`: bu olaylar her zaman örneklenir (ör. `error`).
 */
export type BaRHooksOptions = {
  sampleRate?: number;
  alwaysSample?: readonly BaRHookEvent[];
};

/**
 * Payload boyut bütçesi aşıldığında uygulanacak davranış.
 * - `warn` (varsayılan): gövde gönderilir, hook + log ile bildirilir.
 * - `reject`: gövde `null` yapılır ve 413 `PAYLOAD_TOO_LARGE` döner.
 */
export type PayloadBudgetPolicy = 'warn' | 'reject';

export interface ResponseBuilderOptions {
  defaultHeaders?: Record<string, string>;
  environment?: 'development' | 'production' | 'test';
  includeStack?: boolean;
  logger?: Logger;
  hooks?: BaRHooks;
  /**
   * Gövde boyutu için üst sınır (bayt). Aşıldığında
   * `payload_budget_exceeded` hook'u ateşlenir.
   */
  maxBodyBytes?: number;
  timingHeader?: boolean | "server-timing" | "x-response-time" | "both";
  /**
   * Bütçe aşımı davranışı. Varsayılan: `warn`.
   */
  payloadBudgetPolicy?: PayloadBudgetPolicy;
}
