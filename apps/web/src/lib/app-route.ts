import { ApiError } from '@awez/api';

/** A call to one of the app's own routes (`/api/auth/*`, `/api/locale`), with the API's errors. */
export async function appRoute<T>(path: string, locale: string, init: RequestInit = {}): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      headers: { Accept: 'application/json', 'Accept-Language': locale, ...init.headers },
    });
  } catch {
    throw ApiError.network();
  }

  if (!response.ok) {
    throw await ApiError.fromResponse(response);
  }

  return (await response.json()) as T;
}

export function jsonBody(body: unknown): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
