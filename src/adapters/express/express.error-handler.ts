import { NextFunction, Request, Response } from "express";
import { ResponseBuilder } from "../../core/response.factory";
import { ExpressDispatcher } from "./express.dispatcher";
import {
  BarErrorHandlerOptions,
  resolveErrorResponse,
} from "../shared/error-handler.util";

export function barErrorHandler(options?: BarErrorHandlerOptions) {
  return (err: unknown, _req: Request, res: Response, next: NextFunction): void => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const resolved = resolveErrorResponse(err, options);
    const dispatcher = new ExpressDispatcher(res);
    const builder =
      (res as Response & { bar?: ResponseBuilder }).bar ??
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
