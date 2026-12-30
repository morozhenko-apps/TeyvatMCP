export function noStore(response: Response): Response {
  const result = new Response(response.body, response);
  result.headers.set("Cache-Control", "no-store");
  return result;
}

export function failure(status: number, headers?: HeadersInit): Response {
  return noStore(new Response(null, { status, headers }));
}

export class BodyLimitError extends Error {}

export async function boundedBody(message: Request | Response, limit: number): Promise<ArrayBuffer> {
  const length = Number(message.headers.get("Content-Length"));
  if (length > limit) throw new BodyLimitError();
  const buffer = new Uint8Array(limit);
  const reader = message.body?.getReader();
  if (!reader) return buffer.buffer.slice(0, 0);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return buffer.buffer.slice(0, size);
      if (size + value.byteLength > limit) throw new BodyLimitError();
      buffer.set(value, size);
      size += value.byteLength;
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}
