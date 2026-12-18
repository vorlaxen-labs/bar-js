import { BaRContext } from "../types/bar-context.types";
import { IncomingHttpRequest, resolveRequestId } from "../utils/request-id.util";
import { readHeader } from "../utils/header.util";

export type BaRContextFactoryOptions = {
  requestIdHeaders?: readonly string[];
};

export class BaRContextFactory {
  public static create(
    req: IncomingHttpRequest,
    options: BaRContextFactoryOptions = {},
  ): BaRContext {
    const ctx: BaRContext = {
      request_id: resolveRequestId(req, options.requestIdHeaders),
      start_time: Date.now(),
    };

    // Cache doğrulaması (ETag / If-None-Match) için istek başlığı.
    const ifNoneMatch = readHeader(req, "if-none-match");
    if (ifNoneMatch) ctx.if_none_match = ifNoneMatch;

    const accept = readHeader(req, "accept");
    if (accept) ctx.accept = accept;

    return ctx;
  }
}
