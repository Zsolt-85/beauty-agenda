/** A user-facing failure with an HTTP status. Safe to serialize to clients. */
export class RouteError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
  }
}
