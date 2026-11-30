/** Minimal browser API helper for session-authenticated same-origin calls. */
export async function apiSend<T>(url: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  const record = (json ?? {}) as { ok?: boolean; data?: T; error?: { message?: string } };

  if (!response.ok || record.ok === false) {
    throw new Error(record.error?.message ?? `Permintaan gagal (${response.status}).`);
  }

  return record.data as T;
}
