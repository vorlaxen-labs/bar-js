export interface BaRContext {
  /**
   * Unique request identifier (trace/correlation id)
   */
  request_id: string;

  /**
   * Request start timestamp (ms)
   */
  start_time: number;

  /**
   * Gelen `If-None-Match` başlığı. ETag doğrulaması (304) için kullanılır.
   */
  if_none_match?: string;

  /**
   * Gelen `Accept` başlığı.
   */
  accept?: string;
}
