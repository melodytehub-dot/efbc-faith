// Small client for the site API (served by worker/index.ts on the same origin).

import { displayText } from "./display-text";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
};

const publicTextFields = new Set([
  "bio", "body", "description", "excerpt", "location", "name", "request", "role", "text", "title", "topic",
]);

function formatPublicText(data: unknown): unknown {
  if (Array.isArray(data)) return data.map(formatPublicText);
  if (!data || typeof data !== "object") return data;

  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      publicTextFields.has(key) && typeof value === "string" ? displayText(value) : formatPublicText(value),
    ]),
  );
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const init: RequestInit = {
    method: options.method ?? (options.body !== undefined || options.form ? "POST" : "GET"),
    credentials: "same-origin",
    cache: "no-store",
  };
  if (options.form) {
    init.body = options.form;
  } else if (options.body !== undefined) {
    init.headers = { "content-type": "application/json" };
    init.body = JSON.stringify(options.body);
  }

  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError("We could not reach the server. Check your connection and try again.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error || "Something went wrong. Please try again.", res.status);

  // Public display text can be reformatted without changing the values used by editors.
  if (init.method === "GET" && path.startsWith("/api/") && !path.startsWith("/api/admin/")) {
    return formatPublicText(data) as T;
  }
  return data as T;
}
