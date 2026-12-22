export class ClientApiError extends Error {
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
    this.name = "ClientApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiSuccess<T> {
  ok: true;
  data: T;
}

interface ApiFailure {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ClientApiError(
      0,
      "Unable to reach the server. Check your internet connection and try again.",
      "NETWORK_ERROR"
    );
  }

  let json: ApiSuccess<T> | ApiFailure | null = null;
  try {
    json = (await response.json()) as ApiSuccess<T> | ApiFailure;
  } catch {
    json = null;
  }

  if (response.status === 401 && typeof window !== "undefined") {
    const isAuthRoute = window.location.pathname.startsWith("/login");
    if (!isAuthRoute) {
      window.location.href = "/login?expired=1";
    }
  }

  if (!response.ok || !json || !json.ok) {
    const message =
      json && !json.ok && json.error?.message
        ? json.error.message
        : "Something went wrong. Please try again.";
    const code =
      json && !json.ok && json.error?.code ? json.error.code : "API_ERROR";
    const details =
      json && !json.ok ? json.error?.details : undefined;
    throw new ClientApiError(response.status, message, code, details);
  }

  return json.data;
}
