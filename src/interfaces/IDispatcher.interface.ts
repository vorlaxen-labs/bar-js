import type { ResponseError } from "./IResponse.interface";

export interface IBaRDispatcher {
  dispatch(result: BaRFinalResult): any;
}

export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "lax" | "strict" | "none";
  path?: string;
  domain?: string;
  maxAge?: number;
  expires?: Date;
}

export interface BaRCookie {
  name: string;
  value: string;
  options?: CookieOptions;
}

/**
 * Yanıt gövdesi. Zarf alanlarına ek olarak RFC 9457 Problem Details
 * extension member'ları (`type`, `title`, `detail`, ...) taşıyabilir.
 */
export interface BaRResponseBody {
  success: boolean;
  message?: string;
  data: any;
  timestamp: string;
  metadata: any;
  error?: ResponseError;
  [key: string]: unknown;
}

export interface BaRFinalResult {
  body: BaRResponseBody;
  statusCode: number;
  headers: Record<string, any>;
  cookies: BaRCookie[];
}
