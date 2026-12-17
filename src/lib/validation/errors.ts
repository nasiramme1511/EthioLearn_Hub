export type AppErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "SERVICE_UNAVAILABLE"
  | "ENTITLEMENT_REQUIRED"
  | "EXAM_CLOSED"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: AppErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const errors = {
  badRequest: (message: string, details?: unknown) => new AppError(400, "BAD_REQUEST", message, details),
  validation: (details: unknown) => new AppError(422, "VALIDATION_ERROR", "Invalid request", details),
  unauthorized: (message = "Authentication required") => new AppError(401, "UNAUTHORIZED", message),
  forbidden: (message = "You do not have permission to perform this action") => new AppError(403, "FORBIDDEN", message),
  notFound: (message = "Resource not found") => new AppError(404, "NOT_FOUND", message),
  conflict: (message: string) => new AppError(409, "CONFLICT", message),
  rateLimited: (message = "Too many requests") => new AppError(429, "RATE_LIMITED", message),
  payloadTooLarge: (message = "Request body is too large") => new AppError(413, "PAYLOAD_TOO_LARGE", message),
  serviceUnavailable: (message = "Service temporarily unavailable") =>
    new AppError(503, "SERVICE_UNAVAILABLE", message),
  entitlement: (message = "This feature requires a premium subscription") => new AppError(403, "ENTITLEMENT_REQUIRED", message),
  examClosed: (message = "The submission deadline has passed") => new AppError(409, "EXAM_CLOSED", message),
};
