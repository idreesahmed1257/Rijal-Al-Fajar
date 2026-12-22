import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    status: number,
    message: string,
    code: string = "API_ERROR",
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function jsonOk<T>(data: T, status: number = 200): NextResponse {
  return NextResponse.json(
    { ok: true, data },
    {
      status,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}

export function jsonError(
  status: number,
  message: string,
  code: string = "API_ERROR",
  details?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return jsonError(error.status, error.message, error.code, error.details);
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return jsonError(
      400,
      firstIssue?.message ?? "Please check the submitted fields.",
      "VALIDATION_ERROR",
      {
        fieldErrors: error.flatten().fieldErrors,
      }
    );
  }

  if (error instanceof SyntaxError) {
    return jsonError(400, "Invalid request body.", "INVALID_JSON");
  }

  return jsonError(
    500,
    "Something went wrong. Please try again.",
    "INTERNAL_ERROR"
  );
}
