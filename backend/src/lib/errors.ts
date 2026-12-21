export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fields?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.fields ? { fields: this.fields } : {}),
      },
    };
  }
}

export const Errors = {
  badRequest: (msg = "Bad request", fields?: Record<string, string>) =>
    new ApiError(400, "BAD_REQUEST", msg, fields),
  unauthorized: (msg = "Authentication required") =>
    new ApiError(401, "UNAUTHORIZED", msg),
  forbidden: (msg = "Insufficient permissions") =>
    new ApiError(403, "FORBIDDEN", msg),
  notFound: (msg = "Resource not found") =>
    new ApiError(404, "NOT_FOUND", msg),
  conflict: (msg = "Conflict — stale update or duplicate record") =>
    new ApiError(409, "CONFLICT", msg),
  validation: (msg = "Validation failed", fields?: Record<string, string>) =>
    new ApiError(422, "VALIDATION_ERROR", msg, fields),
  rateLimited: (msg = "Too many requests") =>
    new ApiError(429, "RATE_LIMITED", msg),
  internal: (msg = "Internal server error") =>
    new ApiError(500, "INTERNAL_ERROR", msg),
};
