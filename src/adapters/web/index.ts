import { ResponseBuilder } from "../../core/response.factory";
import { BaRContextFactory } from "../../core/context.factory";
import { BarAdapterOptions } from "../shared/adapter-options.types";
import { WebDispatcher } from "./web.dispatcher";

export { WebDispatcher } from "./web.dispatcher";

export function createWebBar(request?: Request, options?: BarAdapterOptions) {
  const headers: Record<string, string | undefined> = {};
  if (request) {
    request.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
  }

  const context = BaRContextFactory.create(
    { headers },
    { requestIdHeaders: options?.requestIdHeaders },
  );

  return new ResponseBuilder(new WebDispatcher(), options, context);
}
