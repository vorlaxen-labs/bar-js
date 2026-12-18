import {
  CursorPaginationMeta,
  HeaderValue,
  IMetadata,
  OffsetPaginationMeta,
  PaginateOptions,
  ProblemDetails,
  QueuedCookie,
  ResponseBuilderOptions,
  ResponseError,
} from "../interfaces/IResponse.interface";
import { errorCodeForStatus } from "../constants/error-codes.constant";
import { StatusCodes } from "../constants/status-codes.constant";
import { MetadataFactory, MetadataOptions } from "./metadata.factory";
import { ResponseAs } from "./as.factory";
import {
  BaRFinalResult,
  IBaRDispatcher,
} from "../interfaces/IDispatcher.interface";
import { BaRContext } from "../types/bar-context.types";
import { BaRHookEvent } from "../interfaces";
import { estimatePayloadBytes } from "../utils/payload-size.util";
import { computeEtag, etagMatches } from "../utils/etag.util";
import { buildDeprecationLinks, buildLinkHeader } from "../utils/link.util";

/** Problem gövdesinde zarf alanlarıyla çakışan anahtarlar. */
const RESERVED_PROBLEM_KEYS = new Set([
  "type",
  "title",
  "status",
  "detail",
  "instance",
  "errors",
  "success",
  "message",
  "data",
  "timestamp",
  "metadata",
  "error",
]);

export type DeprecationOptions = {
  /** API'nin kullanımdan kaldırılacağı tarih. */
  sunset?: string | Date;
  /** Kullanıcıya yönlendirilecek dokümantasyon bağlantısı. */
  link?: string;
  /** Serbest metin not (özel başlık olarak gönderilir). */
  note?: string;
};

export type RateLimitOptions = {
  limit: number;
  remaining: number;
  /** Unix saniye cinsinden sıfırlanma zamanı veya bir `Date`. */
  reset: number | Date;
  /** `RateLimit-Policy` başlığı için politika adı. */
  policy?: string;
  /** Eski `X-RateLimit-*` başlıklarını da gönder. */
  legacy?: boolean;
};

export class ResponseBuilder<T = unknown, M extends IMetadata = IMetadata> {
  private _statusCode: number = StatusCodes.SUCCESSFUL.OK;
  private _successOverride: boolean | undefined;
  private _message: string | undefined;
  private _data: T | null = null;
  private _metadata: Partial<M> = {};
  private _headers: Record<string, HeaderValue> = {};
  private _cookies: QueuedCookie[] = [];
  private _error: ResponseError | undefined;
  private _problem: ProblemDetails | undefined;
  private _etag: string | true | undefined;
  private _degraded: boolean = false;

  constructor(
    private readonly dispatcher?: IBaRDispatcher,
    private readonly options?: ResponseBuilderOptions,
    private readonly context?: BaRContext,
  ) {}

  /**
   * Sets the HTTP status code. Resets any previous {@link forceSuccess} override.
   * @param code - HTTP status code (e.g. `200`, `404`).
   */
  public status(code: number): this {
    this._statusCode = code;
    this._successOverride = undefined;
    this._error = undefined;
    this._degraded = false;
    return this;
  }

  /**
   * Overrides the inferred `success` flag regardless of status code.
   * @param value - Desired success state.
   */
  public forceSuccess(value: boolean): this {
    this._successOverride = value;
    return this;
  }

  public message(msg: string): this {
    this._message = msg;
    return this;
  }

  public data(data: T | null): this {
    this._data = data;
    return this;
  }

  /**
   * Merges partial metadata. Multiple calls are additive — later keys win.
   * @param meta - Partial metadata to merge.
   */
  public setMeta(meta: Partial<M>): this {
    this._metadata = { ...this._metadata, ...meta };
    return this;
  }

  /**
   * Like {@link setMeta} but auto-populates `server_time`, `request_id`, etc.
   * @param options - Forwarded to `MetadataFactory.create`.
   */
  public withMetadata(options?: MetadataOptions): this {
    const generated = MetadataFactory.create({
      status_code: this._statusCode,
      ...options,
    });

    this._metadata = {
      ...this._metadata,
      ...(generated as unknown as Partial<M>),
    };
    return this;
  }

  /**
   * Sets `data` and `metadata.pagination` (offset or cursor strategy).
   *
   * `options.links` verildiğinde RFC 8288 `Link` başlığı da üretilir.
   */
  public paginate(data: T, options: PaginateOptions): this {
    if (options.limit <= 0) {
      throw new Error("BaR.paginate: limit must be greater than 0");
    }

    if (options.strategy === "cursor") {
      const nextCursor = options.next_cursor ?? null;
      const prevCursor = options.prev_cursor ?? null;
      const pagination: CursorPaginationMeta = {
        strategy: "cursor",
        limit: options.limit,
        next_cursor: nextCursor,
        prev_cursor: prevCursor,
        has_next:
          options.has_next ??
          (nextCursor !== null && nextCursor.length > 0),
        has_prev:
          options.has_prev ??
          (prevCursor !== null && prevCursor.length > 0),
      };

      this.data(data).setMeta({ pagination } as unknown as Partial<M>);
    } else {
      const { total, page, limit } = options;
      const pagination: OffsetPaginationMeta = {
        strategy: "offset",
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
        has_next: page * limit < total,
        has_prev: page > 1,
      };

      this.data(data).setMeta({ pagination } as unknown as Partial<M>);
    }

    if (options.links) {
      const link = buildLinkHeader(options.links);
      if (link) this.appendLinkHeader(link);
    }

    return this;
  }

  /**
   * Structured error payload included in the response body when `success` is false.
   */
  public withError(error: ResponseError): this {
    this._error = error;
    return this;
  }

  /**
   * Kısmi başarı (degraded) yanıtı: veri döner ama `success` false'tur ve
   * gövde bir hata taşır.
   *
   * @param data - Kısmen üretilmiş veri.
   * @param error - Alt sistemin hatası.
   * @param message - İsteğe bağlı kullanıcı mesajı.
   */
  public partial(data: T, error: ResponseError, message?: string): this {
    this._data = data;
    this._error = error;
    this._successOverride = false;
    this._degraded = true;
    if (message !== undefined) this._message = message;
    return this;
  }

  /**
   * RFC 9457 Problem Details moduna geçer. Gövde `application/problem+json`
   * olarak gönderilir; zarf alanları extension member olarak korunur.
   *
   * @param problem - Problem Details alanları (`type`, `title`, `detail`, ...).
   */
  public withProblem(problem: ProblemDetails): this {
    this._problem = { ...problem };
    this._successOverride = false;
    if (!this._headers["Content-Type"]) {
      this._headers["Content-Type"] = "application/problem+json";
    }
    return this;
  }

  /**
   * Güçlü ETag üretir ve `If-None-Match` eşleşirse 304 (gövdesiz) döner.
   *
   * @param value - Verilmezse gövdenin hash'i kullanılır; verilirse elle ETag.
   */
  public withEtag(value: string | true = true): this {
    this._etag = value;
    return this;
  }

  /**
   * RFC 8594 Deprecation / Sunset başlıklarını ekler.
   *
   * @param options - `sunset` tarihi, dokümantasyon `link`i ve serbest `note`.
   */
  public deprecate(options: DeprecationOptions = {}): this {
    const headers: Record<string, HeaderValue> = {};

    if (options.sunset) {
      const date =
        typeof options.sunset === "string"
          ? new Date(options.sunset)
          : options.sunset;

      if (!Number.isNaN(date.getTime())) {
        headers["Deprecation"] = `@${Math.floor(date.getTime() / 1000)}`;
        headers["Sunset"] = date.toUTCString();
      }
    }

    if (headers["Deprecation"] === undefined) {
      headers["Deprecation"] = "true";
    }

    if (options.note) {
      headers["X-Deprecation-Note"] = options.note;
    }

    const links = buildDeprecationLinks(options.link);
    if (links) this.appendLinkHeader(links);

    return this.setHeaders(headers);
  }

  /**
   * `Retry-After` başlığı ekler (saniye sayısı veya tarih).
   */
  public retryAfter(seconds: number | Date): this {
    const value =
      typeof seconds === "number"
        ? String(Math.max(0, Math.ceil(seconds)))
        : seconds.toUTCString();
    return this.setHeaders("Retry-After", value);
  }

  /**
   * Rate limit başlıklarını ekler (RFC 9331 + isteğe bağlı legacy başlıklar).
   */
  public rateLimit(options: RateLimitOptions): this {
    const reset =
      typeof options.reset === "number"
        ? options.reset
        : Math.floor(options.reset.getTime() / 1000);

    const headers: Record<string, HeaderValue> = {
      "RateLimit-Limit": String(options.limit),
      "RateLimit-Remaining": String(options.remaining),
      "RateLimit-Reset": String(reset),
    };

    if (options.policy) {
      headers["RateLimit-Policy"] = options.policy;
    }

    if (options.legacy) {
      headers["X-RateLimit-Limit"] = String(options.limit);
      headers["X-RateLimit-Remaining"] = String(options.remaining);
      headers["X-RateLimit-Reset"] = String(reset);
    }

    return this.setHeaders(headers);
  }

  public setHeaders(key: string, value: HeaderValue): this;
  public setHeaders(headers: Record<string, HeaderValue>): this;
  public setHeaders(
    keyOrHeaders: string | Record<string, HeaderValue>,
    value?: HeaderValue,
  ): this {
    if (typeof keyOrHeaders === "string") {
      if (value !== undefined) {
        this._headers[keyOrHeaders] = value;
      }
    } else {
      this._headers = { ...this._headers, ...keyOrHeaders };
    }

    return this;
  }

  /** Alias for {@link setHeaders} (single header). */
  public header(key: string, value: HeaderValue): this {
    return this.setHeaders(key, value);
  }

  public setCookies(name: string, value: string, options?: Record<string, unknown>): this;
  public setCookies(cookies: Record<string, string>, options?: Record<string, unknown>): this;
  public setCookies(
    nameOrCookies: string | Record<string, string>,
    valueOrOptions?: string | Record<string, unknown>,
    options?: Record<string, unknown>,
  ): this {
    if (typeof nameOrCookies === "string") {
      if (typeof valueOrOptions === "string") {
        this._cookies.push({ name: nameOrCookies, value: valueOrOptions, options });
      }
    } else {
      const sharedOptions = typeof valueOrOptions === "object" ? valueOrOptions : undefined;
      for (const [name, value] of Object.entries(nameOrCookies)) {
        this._cookies.push({ name, value, options: sharedOptions });
      }
    }

    return this;
  }

  /** Var olan `Link` başlığına yeni parçaları ekler. */
  private appendLinkHeader(link: string): void {
    const existing = this._headers["Link"];
    if (typeof existing === "string" && existing.length > 0) {
      this._headers["Link"] = `${existing}, ${link}`;
    } else {
      this._headers["Link"] = link;
    }
  }

  private resolvePublicErrorMessage(error: unknown): string {
    const isProd = this.options?.environment === "production";

    if (isProd) {
      return "Internal Server Error";
    }

    if (error instanceof Error) {
      if (this.options?.includeStack && error.stack) {
        return error.stack;
      }
      return error.message;
    }

    return "Internal Server Error";
  }

  /**
   * Resolves a promise into {@link data}. On rejection, falls back to `500`.
   * In `production` environment, error details are not exposed to clients.
   * @param promise - Promise whose resolved type matches `T`.
   */
  public async wrap(promise: Promise<T>): Promise<this> {
    try {
      this.data(await promise);
    } catch (error: unknown) {
      const msg = this.resolvePublicErrorMessage(error);
      this.status(StatusCodes.SERVER_ERROR.INTERNAL_SERVER_ERROR)
        .data(null)
        .message(msg)
        .forceSuccess(false)
        .withError({
          code: "INTERNAL_SERVER_ERROR",
          message: msg,
        });

      this.emitEvent("error", {
        error,
        message: msg,
        statusCode: StatusCodes.SERVER_ERROR.INTERNAL_SERVER_ERROR,
      });
    }

    return this;
  }

  /**
   * Transforms the current data payload. Skipped when `data` is `null`.
   * @param fn - Pure transform function `(data: T) => U`.
   * @typeParam U - Output type after transformation.
   */
  public transform<U>(fn: (data: T) => U): ResponseBuilder<U, M> {
    const next = this as unknown as ResponseBuilder<U, M>;

    if (this._data !== null) {
      (next as unknown as ResponseBuilder<U, M>)["_data"] = fn(this._data);
    }

    return next;
  }

  /**
   * Conditionally applies a builder callback. Return value is ignored.
   * @param condition - When `true`, `fn` is invoked.
   * @param fn        - Callback that mutates the builder.
   */
  public when(condition: boolean, fn: (builder: this) => void): this {
    if (condition) fn(this);
    return this;
  }

  public get as(): ResponseAs<T, M> {
    return new ResponseAs(this);
  }

  /**
   * Hook'u örnekleme politikasına göre yayar. Örneklenmeyen olaylarda
   * payload kopyalanmaz (sıcak yolda `structuredClone` maliyeti düşer).
   */
  private emitEvent(event: BaRHookEvent, payload: unknown, clone = false): void {
    const hooks = this.options?.hooks;
    if (!hooks?.hasListeners(event)) return;
    if (!hooks.shouldSample(event, this.context?.request_id)) return;

    hooks.emit(event, clone ? structuredClone(payload) : payload);
  }

  /**
   * Assembles and optionally dispatches the final response.
   *
   * Hook order: `before_build` → assemble → `after_build`
   * → `before_dispatch` → dispatch → `after_dispatch`
   */
  public build(): BaRFinalResult {
    this.emitEvent("before_build", { statusCode: this._statusCode });

    const now = new Date();
    const iso = now.toISOString();
    const durationMs = this.context
      ? Math.max(0, now.getTime() - this.context.start_time)
      : undefined;

    const isSuccess =
      this._successOverride ?? (this._statusCode >= 200 && this._statusCode < 400);

    const finalMetadata = MetadataFactory.create(
      {
        status_code: this._statusCode,
        server_time: iso,
        ...(durationMs !== undefined ? { duration_ms: durationMs } : {}),
        ...this._metadata,
      },
      { request_id: this.context?.request_id },
    );

    const normalizedData = this._data === undefined ? null : this._data;

    const body: BaRFinalResult["body"] = {
      success: isSuccess,
      data: normalizedData,
      timestamp: iso,
      metadata: finalMetadata,
    };

    if (isSuccess) {
      body.message = this._message ?? "Operation successful";
    } else {
      const fallbackMessage = this._message ?? "Operation failed";
      body.error = this._error ?? {
        code: errorCodeForStatus(this._statusCode),
        message: fallbackMessage,
      };

      if (this._degraded || this._problem) {
        body.message = this._message ?? fallbackMessage;
      }
    }

    if (this._problem) {
      const problem = this._problem;
      body.type = problem.type ?? "about:blank";
      body.title = problem.title ?? errorCodeForStatus(this._statusCode);
      body.status = problem.status ?? this._statusCode;
      body.detail = problem.detail ?? this._message;

      if (problem.instance !== undefined) body.instance = problem.instance;
      if (problem.errors !== undefined) body.errors = problem.errors;

      for (const [key, value] of Object.entries(problem)) {
        if (RESERVED_PROBLEM_KEYS.has(key)) continue;
        body[key] = value;
      }

      if (!this._headers["Content-Type"]) {
        this._headers["Content-Type"] = "application/problem+json";
      }
    }

    let statusCode = this._statusCode;

    // Payload boyut bütçesi.
    const maxBytes = this.options?.maxBodyBytes;
    if (maxBytes !== undefined && maxBytes > 0) {
      const bytes = estimatePayloadBytes(body);

      if (bytes > maxBytes) {
        this.emitEvent("payload_budget_exceeded", {
          bytes,
          limit: maxBytes,
          statusCode,
        });
        this.options?.logger?.warn?.(
          "BaR response payload exceeds the configured budget",
          { bytes, limit: maxBytes },
        );

        if (this.options?.payloadBudgetPolicy === "reject") {
          statusCode = StatusCodes.CLIENT_ERROR.PAYLOAD_TOO_LARGE;
          body.success = false;
          body.data = null;
          body.message = "Response payload exceeds the configured budget";
          body.error = {
            code: "PAYLOAD_TOO_LARGE",
            message: body.message,
          };
        }
      }
    }

    // ETag üretimi ve `If-None-Match` doğrulaması (304).
    if (this._etag !== undefined) {
      const etag =
        this._etag === true ? computeEtag(JSON.stringify(body)) : this._etag;

      this._headers["ETag"] = etag;

      if (etagMatches(this.context?.if_none_match, etag)) {
        statusCode = StatusCodes.REDIRECTION.NOT_MODIFIED;
      }
    }

    body.metadata.status_code = statusCode;

    if (durationMs !== undefined && this.options?.timingHeader) {
      const mode =
        this.options.timingHeader === true ? "server-timing" : this.options.timingHeader;
      if ((mode === "server-timing" || mode === "both") && !this._headers["Server-Timing"]) {
        this._headers["Server-Timing"] = `bar;dur=${durationMs}`;
      }
      if ((mode === "x-response-time" || mode === "both") && !this._headers["X-Response-Time"]) {
        this._headers["X-Response-Time"] = `${durationMs}ms`;
      }
    }

    const result: BaRFinalResult = {
      body,
      statusCode,
      headers: this._headers,
      cookies: this._cookies,
    };

    this.emitEvent("after_build", result, true);
    this.options?.logger?.debug?.("BaR built response", result);

    if (this.dispatcher) {
      this.emitEvent("before_dispatch", result, true);
      const dispatched = this.dispatcher.dispatch(result);
      this.emitEvent("after_dispatch", result, true);
      this.options?.logger?.info?.("BaR dispatched response", {
        statusCode,
        success: isSuccess,
      });

      return dispatched;
    }

    return result;
  }
}
