import { getCorsHeaders } from "./cors.ts";

/** An error whose message is safe to send to the app. */
export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "HttpError";
  }
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
  });
}

export function preflight(req: Request): Response | null {
  if (req.method !== "OPTIONS") return null;
  return new Response("ok", { headers: getCorsHeaders(req) });
}

export function errorResponse(req: Request, error: unknown): Response {
  if (error instanceof HttpError) {
    return json(req, { error: error.message }, error.status);
  }
  console.error("Unhandled error:", errorMessage(error));
  return json(req, { error: "Internal server error" }, 500);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Reads a JSON object body, or throws a 400. */
export async function readJsonObject(
  req: Request,
): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object");
  }
  return body as Record<string, unknown>;
}

export function requireEnv(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`${name} not configured`);
  return value;
}

export function envOr(name: string, fallback: string): string {
  return Deno.env.get(name)?.trim() || fallback;
}

export class ProviderError extends Error {
  constructor(
    public readonly provider: string,
    public readonly status: number,
    message: string,
  ) {
    super(`${provider} ${status}: ${message}`);
    this.name = "ProviderError";
  }
}

/**
 * POSTs to a model provider with a hard timeout and returns the parsed JSON.
 * A stalled provider must fail fast so the caller can move to its fallback.
 */
export async function providerFetch<T>(
  provider: string,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new ProviderError(provider, 0, errorMessage(error));
  }

  const raw = await response.text();
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    throw new ProviderError(provider, response.status, "invalid JSON response");
  }

  if (!response.ok) {
    throw new ProviderError(
      provider,
      response.status,
      providerErrorDetail(data).slice(0, 300),
    );
  }
  return data as T;
}

function providerErrorDetail(data: unknown): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const error = record.error;
    if (typeof error === "string") return error;
    if (error && typeof error === "object") {
      const message = (error as Record<string, unknown>).message;
      if (typeof message === "string") return message;
    }
    if (typeof record.message === "string") return record.message;
  }
  return "request failed";
}

/** Runs each attempt in order and returns the first success. */
export async function firstSuccess<T>(
  attempts: Array<{ label: string; run: () => Promise<T> }>,
): Promise<{ value: T; label: string; failures: string[] }> {
  const failures: string[] = [];
  for (const attempt of attempts) {
    try {
      const value = await attempt.run();
      return { value, label: attempt.label, failures };
    } catch (error) {
      const message = errorMessage(error);
      console.error(`${attempt.label} failed:`, message);
      failures.push(`${attempt.label}: ${message}`);
    }
  }
  throw new Error(`All providers failed (${failures.join("; ")})`);
}
