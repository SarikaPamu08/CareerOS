import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

// Custom operational error handled centrally by centralErrorHandler
export class AppError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function sendOk<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({
    ok: true,
    data,
    error: null,
  });
}

// Parse any input with Zod and throw a uniform 400 AppError on failure
export function parseWithZod<T>(schema: ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join("; ");
    throw new AppError(
      400,
      message || "Invalid request input.",
      parsed.error.flatten()
    );
  }
  return parsed.data;
}

// Wrap async route handlers so rejected promises flow into centralErrorHandler
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundApiHandler(
  _req: Request,
  _res: Response,
  next: NextFunction
): void {
  next(new AppError(404, "API route not found."));
}

// Central Express error middleware enforcing { ok: false, data: null, error }
export function centralErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.status).json({
      ok: false,
      data: null,
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  console.error("[server] Unhandled error:", err);
  res.status(500).json({
    ok: false,
    data: null,
    error: "Unexpected server error. Please try again.",
  });
}
