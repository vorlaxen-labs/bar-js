import { ErrorDetail } from "../../interfaces/IResponse.interface";
import { errorCodeForStatus } from "../../constants/error-codes.constant";

export interface MappedError {
  statusCode?: number;
  code?: string;
  message?: string;
  details?: ErrorDetail[];
}

export interface BarErrorHandlerOptions {
  /** Özel hata eşleştirici. `undefined` dönerse varsayılan çözümleyici çalışır. */
  mapError?: (err: unknown) => MappedError | undefined;
  /** Bilinmeyen 500 hatalarında gösterilecek varsayılan mesaj. */
  defaultMessage?: string;
  /** `true` ise `err.stack` bilgisini `details` içine ekler (yalnızca geliştirme ortamı için önerilir). */
  includeStack?: boolean;
}

export interface ResolvedError {
  statusCode: number;
  code: string;
  message: string;
  details?: ErrorDetail[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractValidationDetails(err: Record<string, unknown>): ErrorDetail[] | undefined {
  // ZodError: err.issues
  if (err.name === "ZodError" && Array.isArray(err.issues)) {
    return err.issues.map((issue) => {
      const item = isRecord(issue) ? issue : {};
      const path = Array.isArray(item.path) ? item.path.join(".") : undefined;
      return {
        ...(path ? { field: path } : {}),
        message: typeof item.message === "string" ? item.message : "Validation error",
        ...(typeof item.code === "string" ? { code: item.code } : {}),
      };
    });
  }

  // Fastify / Ajv: err.validation
  if (Array.isArray(err.validation)) {
    return err.validation.map((v) => {
      const item = isRecord(v) ? v : {};
      const field =
        typeof item.instancePath === "string" && item.instancePath.length > 0
          ? item.instancePath.replace(/^\//, "").replace(/\//g, ".")
          : undefined;
      return {
        ...(field ? { field } : {}),
        message: typeof item.message === "string" ? item.message : "Validation error",
        ...(typeof item.keyword === "string" ? { code: item.keyword } : {}),
      };
    });
  }

  return undefined;
}

export function resolveErrorResponse(
  err: unknown,
  options?: BarErrorHandlerOptions,
): ResolvedError {
  const custom = options?.mapError?.(err);
  if (custom) {
    const statusCode =
      typeof custom.statusCode === "number" && custom.statusCode >= 400 && custom.statusCode < 600
        ? custom.statusCode
        : 500;
    return {
      statusCode,
      code: custom.code ?? errorCodeForStatus(statusCode),
      message: custom.message ?? options?.defaultMessage ?? "Internal Server Error",
      ...(custom.details ? { details: custom.details } : {}),
    };
  }

  if (isRecord(err)) {
    const validationDetails = extractValidationDetails(err);
    if (validationDetails) {
      return {
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        details: validationDetails,
      };
    }

    const rawStatus =
      typeof err.statusCode === "number"
        ? err.statusCode
        : typeof err.status === "number"
          ? err.status
          : 500;
    const statusCode = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
    const message =
      typeof err.message === "string" && err.message.length > 0
        ? err.message
        : options?.defaultMessage ?? "Internal Server Error";
    const code =
      typeof err.code === "string" && err.code.length > 0
        ? err.code
        : errorCodeForStatus(statusCode);

    const details: ErrorDetail[] | undefined =
      options?.includeStack && typeof err.stack === "string"
        ? [{ field: "stack", message: err.stack }]
        : undefined;

    return {
      statusCode,
      code,
      message,
      ...(details ? { details } : {}),
    };
  }

  return {
    statusCode: 500,
    code: errorCodeForStatus(500),
    message: typeof err === "string" && err.length > 0 ? err : options?.defaultMessage ?? "Internal Server Error",
  };
}
