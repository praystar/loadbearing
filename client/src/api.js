/** A failed request. `fields` maps field names to messages when the server rejected the input. */
export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Could not reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;
  // The dev proxy answers without JSON when the API is down.
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const { message, details = [] } = data?.error ?? {};
    throw new ApiError(
      message ?? 'The server did not respond properly. Please try again.',
      response.status,
      Object.fromEntries(details.map(({ field, message: text }) => [field, text])),
    );
  }
  return data;
}

/** Builds "?a=1&b=2", leaving out empty values. */
export function queryString(values) {
  const params = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
  return params.size ? `?${params}` : '';
}
