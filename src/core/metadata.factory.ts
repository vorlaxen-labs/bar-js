import { IMetadata } from "../interfaces/IResponse.interface";
import { CryptoUtil } from "../utils/crypto.util";

export type MetadataOptions = Partial<IMetadata> & Record<string, any>;

export type MetadataContext = {
  request_id?: string;
  /** İstek başlangıç zamanı (ms). Varsa `duration_ms` hesaplanır. */
  start_time?: number;
};

export class MetadataFactory {
  public static create(
    options: MetadataOptions = {},
    context?: MetadataContext,
  ): IMetadata {
    const durationMs =
      typeof options.duration_ms === "number"
        ? options.duration_ms
        : context?.start_time !== undefined
          ? Math.max(0, Date.now() - context.start_time)
          : undefined;

    const metadata: IMetadata = {
      request_id: context?.request_id ?? CryptoUtil.generateUUID(),
      server_time: options.server_time ?? new Date().toISOString(),
      status_code: 200,
    };

    if (durationMs !== undefined) {
      metadata.duration_ms = durationMs;
    }

    return { ...metadata, ...options };
  }
}
