import { FastifyReply, FastifyRequest } from "fastify";
import { ResponseBuilder } from "../../core/response.factory";
import { FastifyDispatcher } from "./fastify.dispatcher";
import {
  BarErrorHandlerOptions,
  resolveErrorResponse,
} from "../shared/error-handler.util";

export function createBarFastifyErrorHandler(options?: BarErrorHandlerOptions) {
  return (err: unknown, _request: FastifyRequest, reply: FastifyReply): void => {
    if (reply.sent) {
      return;
    }

    const resolved = resolveErrorResponse(err, options);
    const dispatcher = new FastifyDispatcher(reply);
    const builder =
      (reply as FastifyReply & { bar?: ResponseBuilder }).bar ??
      new ResponseBuilder(dispatcher);

    const result = builder
      .status(resolved.statusCode)
      .withError({
        code: resolved.code,
        message: resolved.message,
        ...(resolved.details ? { details: resolved.details } : {}),
      })
      .build();

    dispatcher.dispatch(result);
  };
}
