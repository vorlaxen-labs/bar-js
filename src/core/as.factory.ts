import { errorCodeForStatus } from '../constants/error-codes.constant';
import { StatusCodes } from '../constants/status-codes.constant';
import { ErrorDetail, IMetadata, ProblemDetails, ResponseError } from '../interfaces/IResponse.interface';
import { normalizeValidationErrors } from '../utils/validation-error.util';
import { ResponseBuilder } from './response.factory';

export class ResponseAs<T, M extends IMetadata> {
  constructor(private readonly _builder: ResponseBuilder<T, M>) {}

  private clientError(
    status: number,
    message: string,
    code?: string,
    details?: ErrorDetail[],
  ): ResponseBuilder<T, M> {
    return this._builder
      .status(status)
      .data(null as T)
      .message(message)
      .forceSuccess(false)
      .withError({
        code: code ?? errorCodeForStatus(status),
        message,
        ...(details && details.length > 0 ? { details } : {}),
      });
  }

  private serverError(
    status: number,
    message: string,
  ): ResponseBuilder<T, M> {
    return this.clientError(status, message);
  }

  private redirect(status: number, location: string, message: string): ResponseBuilder<T, M> {
    return this._builder
      .status(status)
      .data(null as T)
      .message(message)
      .setHeaders('Location', location);
  }

  // --- SUCCESSFUL (2xx) ---

  public ok(data?: T, message: string = 'Success'): ResponseBuilder<T, M> {
    return this._builder
      .status(StatusCodes.SUCCESSFUL.OK)
      .data((data ?? null) as T)
      .message(message);
  }

  public created(data?: T, message: string = 'Resource created'): ResponseBuilder<T, M> {
    return this._builder
      .status(StatusCodes.SUCCESSFUL.CREATED)
      .data((data ?? null) as T)
      .message(message);
  }

  public accepted(message: string = 'Request accepted'): ResponseBuilder<T, M> {
    return this._builder.status(StatusCodes.SUCCESSFUL.ACCEPTED).message(message);
  }

  public noContent(): ResponseBuilder<T, M> {
    return this._builder
      .status(StatusCodes.SUCCESSFUL.NO_CONTENT)
      .data(null as T)
      .message('');
  }

  public resetContent(message: string = 'Content reset'): ResponseBuilder<T, M> {
    return this._builder
      .status(StatusCodes.SUCCESSFUL.RESET_CONTENT)
      .data(null as T)
      .message(message);
  }

  /**
   * Kısmi başarı: veri döner ama `success` false'tur ve gövde bir hata taşır.
   */
  public partial(
    data: T,
    error: ResponseError,
    message?: string,
  ): ResponseBuilder<T, M> {
    return this._builder.partial(data, error, message);
  }

  // --- REDIRECTION (3xx) ---

  public movedPermanently(location: string, message: string = 'Moved Permanently'): ResponseBuilder<T, M> {
    return this.redirect(StatusCodes.REDIRECTION.MOVED_PERMANENTLY, location, message);
  }

  public found(location: string, message: string = 'Found'): ResponseBuilder<T, M> {
    return this.redirect(StatusCodes.REDIRECTION.FOUND, location, message);
  }

  public temporaryRedirect(location: string, message: string = 'Temporary Redirect'): ResponseBuilder<T, M> {
    return this.redirect(StatusCodes.REDIRECTION.TEMPORARY_REDIRECT, location, message);
  }

  public permanentRedirect(location: string, message: string = 'Permanent Redirect'): ResponseBuilder<T, M> {
    return this.redirect(StatusCodes.REDIRECTION.PERMANENT_REDIRECT, location, message);
  }

  public notModified(message: string = 'Not Modified'): ResponseBuilder<T, M> {
    return this._builder
      .status(StatusCodes.REDIRECTION.NOT_MODIFIED)
      .data(null as T)
      .message(message);
  }

  // --- CLIENT ERRORS (4xx) ---

  public badRequest(message: string = 'Bad Request'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.BAD_REQUEST, message);
  }

  public unauthorized(message: string = 'Unauthorized access'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.UNAUTHORIZED, message);
  }

  public forbidden(message: string = 'Access forbidden'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.FORBIDDEN, message);
  }

  public notFound(message: string = 'Resource not found'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.NOT_FOUND, message);
  }

  public methodNotAllowed(message: string = 'Method not allowed'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.METHOD_NOT_ALLOWED, message);
  }

  public gone(message: string = 'Resource is gone'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.GONE, message);
  }

  public payloadTooLarge(message: string = 'Payload too large'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.PAYLOAD_TOO_LARGE, message);
  }

  public unsupportedMediaType(message: string = 'Unsupported media type'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.UNSUPPORTED_MEDIA_TYPE, message);
  }

  public conflict(message: string = 'Conflict detected'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.CONFLICT, message);
  }

  public unprocessable(message: string = 'Unprocessable entity'): ResponseBuilder<T, M> {
    return this.clientError(StatusCodes.CLIENT_ERROR.UNPROCESSABLE_ENTITY, message);
  }

  public validationError(
    errors: unknown,
    message: string = 'Validation failed',
  ): ResponseBuilder<T, M> {
    const details = normalizeValidationErrors(errors);
    return this.clientError(
      StatusCodes.CLIENT_ERROR.UNPROCESSABLE_ENTITY,
      message,
      'VALIDATION_ERROR',
      details,
    );
  }

  public tooManyRequests(
    message: string = 'Too many requests, please slow down',
    retryAfter?: number | Date,
  ): ResponseBuilder<T, M> {
    const builder = this.clientError(
      StatusCodes.CLIENT_ERROR.TOO_MANY_REQUESTS,
      message,
    );
    if (retryAfter !== undefined) return builder.retryAfter(retryAfter);
    return builder;
  }

  // --- SERVER ERRORS (5xx) ---

  public internalServerError(message: string = 'Internal server error'): ResponseBuilder<T, M> {
    return this.serverError(StatusCodes.SERVER_ERROR.INTERNAL_SERVER_ERROR, message);
  }

  public notImplemented(message: string = 'Not implemented'): ResponseBuilder<T, M> {
    return this.serverError(StatusCodes.SERVER_ERROR.NOT_IMPLEMENTED, message);
  }

  public badGateway(message: string = 'Bad gateway'): ResponseBuilder<T, M> {
    return this.serverError(StatusCodes.SERVER_ERROR.BAD_GATEWAY, message);
  }

  public serviceUnavailable(message: string = 'Service temporarily unavailable'): ResponseBuilder<T, M> {
    return this.serverError(StatusCodes.SERVER_ERROR.SERVICE_UNAVAILABLE, message);
  }

  public gatewayTimeout(message: string = 'Gateway timeout'): ResponseBuilder<T, M> {
    return this.serverError(StatusCodes.SERVER_ERROR.GATEWAY_TIMEOUT, message);
  }

  // --- RFC 9457 Problem Details ---

  /**
   * RFC 9457 Problem Details yanıtı üretir (`application/problem+json`).
   * Zarf alanları (`success`, `data`, `metadata`, ...) extension member
   * olarak korunur; `metadata` daima doludur.
   *
   * @param status - HTTP durum kodu.
   * @param problem - `type`, `title`, `detail`, `instance`, `errors`, ... .
   */
  public problem(
    status: number,
    problem: ProblemDetails = {},
    message?: string,
  ): ResponseBuilder<T, M> {
    return this._builder
      .status(status)
      .data(null as T)
      .forceSuccess(false)
      .withProblem(problem)
      .when(message !== undefined, (b) => b.message(message!));
  }
}
