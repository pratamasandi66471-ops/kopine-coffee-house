export class HttpError extends Error {
  constructor(status, message, options = {}) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = options.details;
  }
}

export const toHttpError = (error) => {
  if (error instanceof HttpError) {
    return error;
  }

  const message = String(error?.message || "Internal Server Error").toLowerCase();

  if (message === "forbidden") {
    return new HttpError(403, "Forbidden");
  }

  if (message === "unauthorized") {
    return new HttpError(401, "Unauthorized");
  }

  if (message.includes("not found")) {
    return new HttpError(404, error.message);
  }

  if (
    message.includes("required") ||
    message.includes("invalid") ||
    message.includes("already") ||
    message.includes("must") ||
    message.includes("cannot") ||
    message.includes("empty") ||
    message.includes("insufficient") ||
    message.includes("exceeds") ||
    message.includes("available")
  ) {
    return new HttpError(400, error.message);
  }

  return new HttpError(error?.status || 500, error?.message || "Internal Server Error");
};
