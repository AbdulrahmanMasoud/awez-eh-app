/** The API's one error shape (`message`, `code`, `errors`), typed. Handle `code`, never the text. */
export type FieldErrors = Readonly<Record<string, readonly string[]>>;

/** Codes the client gives when no answer of the API's shape came back. */
export const clientErrorCodes = {
  /** The request never reached the app's server: offline, or the connection dropped. */
  network: 'network_error',
  /** An answer that is not the API's error shape (a gateway's HTML page, an empty body). */
  unexpected: 'unexpected_response',
} as const;

export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    /** Already translated by the API into the language asked for; empty when there was no answer. */
    message: string,
    readonly code: string,
    /** The HTTP status; 0 when no answer came back. */
    readonly status: number,
    /** Validation messages by field name. */
    readonly errors: FieldErrors = {},
    /** The API's `errors` object as it came: some codes put facts there, not messages (`attempts_left`). */
    readonly details: Readonly<Record<string, unknown>> = {},
  ) {
    super(message);
  }

  get isNetwork(): boolean {
    return this.code === clientErrorCodes.network;
  }

  get isUnauthenticated(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  /**
   * The record is not there, or not for this account, any more. A screen shows this answer even
   * when it still holds an earlier copy (kept for offline), never the copy.
   */
  get isGone(): boolean {
    return this.status === 403 || this.status === 404 || this.status === 410;
  }

  get isValidation(): boolean {
    return this.status === 422;
  }

  /** The first message of a field, for a form. */
  fieldError(field: string): string | undefined {
    return this.errors[field]?.[0];
  }

  /** A number the API put in `errors`, such as `attempts_left`. */
  numberDetail(name: string): number | undefined {
    const value = this.details[name];

    return typeof value === 'number' ? value : undefined;
  }

  static network(): ApiError {
    return new ApiError('', clientErrorCodes.network, 0);
  }

  /** Reads an error answer. Anything that is not the API's shape becomes `unexpected_response`. */
  static async fromResponse(response: Response): Promise<ApiError> {
    const body: unknown = await response
      .clone()
      .json()
      .catch(() => null);

    if (!isRecord(body) || typeof body.code !== 'string') {
      return new ApiError('', clientErrorCodes.unexpected, response.status);
    }

    return new ApiError(
      typeof body.message === 'string' ? body.message : '',
      body.code,
      response.status,
      fieldErrors(body.errors),
      isRecord(body.errors) ? body.errors : {},
    );
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fieldErrors(value: unknown): FieldErrors {
  if (!isRecord(value)) {
    return {};
  }

  const errors: Record<string, readonly string[]> = {};

  for (const [field, messages] of Object.entries(value)) {
    if (Array.isArray(messages)) {
      errors[field] = messages.filter((message): message is string => typeof message === 'string');
    }
  }

  return errors;
}
