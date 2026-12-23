export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly errors: FieldError[];

  constructor(status: number, detail: string, errors: FieldError[] = []) {
    super(detail);
    this.status = status;
    this.detail = detail;
    this.errors = errors;
  }
}

function csrfToken(): string | undefined {
  return document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1];
}

/** The one client for every API call (standard 11): session cookie, CSRF header, Problem Details. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const token = csrfToken();
  if (method !== "GET" && token)
    headers.set("X-XSRF-TOKEN", decodeURIComponent(token));

  const res = await fetch(`/api/v1${path}`, {
    ...init,
    method,
    headers,
    credentials: "same-origin",
  });

  if (!res.ok) {
    const problem = await res.json().catch(() => ({}));
    // A failed login is a 401 too: the login page shows it instead of redirecting to itself.
    if (
      res.status === 401 &&
      path !== "/auth/login" &&
      window.location.pathname !== "/login"
    ) {
      window.location.assign("/login");
    }
    throw new ApiError(
      res.status,
      problem.detail ?? res.statusText,
      problem.errors,
    );
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

/** POST without an id, PUT with it. */
export const save = <R>(path: string, id: string | undefined, body: unknown) =>
  api<R>(id ? `${path}/${id}` : path, {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(body),
  });

export type Page<T> = {
  content: T[];
  page: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
};

/** Every item of a paged list, for the lists that must be complete. */
export async function allPages<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 0, pages = 1; page < pages; page++) {
    const read = await api<Page<T>>(`${path}?size=100&page=${page}`);
    items.push(...read.content);
    pages = read.page.totalPages;
  }
  return items;
}
