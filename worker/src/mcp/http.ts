import { permitsRead, OwnerPolicy, VerifiedGrant } from "../auth/owner";
import { ReadService } from "../service";

export type Verify = (request: Request) => Promise<VerifiedGrant | null>;
export type ProtocolHandler = (request: Request, service: () => ReadService) => Promise<Response>;

// No default verifier or public fallback. Protocol implementation is injected.
export function protectedMcp(policy: OwnerPolicy, verify: Verify,
  service: () => ReadService, protocol: ProtocolHandler) {
  return async (request: Request): Promise<Response> => {
    const reply = (status: number, extra: Record<string, string> = {}) =>
      new Response(null, { status, headers: { "Cache-Control": "no-store", ...extra } });
    try {
      const resource = new URL(policy.resource);
      if (resource.protocol !== "https:" || resource.username || resource.password ||
          resource.search || resource.hash || !policy.subject) return reply(503);
      const url = new URL(request.url);
      if (url.origin !== resource.origin || url.pathname !== resource.pathname || url.search) return reply(404);
      // Browser cross-origin requests are not supported by this private endpoint.
      const origin = request.headers.get("Origin");
      if (origin && origin !== resource.origin) return reply(403);
      const challenge = { "WWW-Authenticate": 'Bearer' };
      if (!/^Bearer [^\s,]+$/i.test(request.headers.get("Authorization") ?? "")) return reply(401, challenge);
      const grant = await verify(request);
      if (!grant) return reply(401, challenge);
      if (!permitsRead(grant, policy)) return reply(403);
      if (request.method !== "POST" && request.method !== "GET" && request.method !== "DELETE")
        return reply(405, { Allow: "POST, GET, DELETE" });
      const response = await protocol(request, service);
      const headers = new Headers(response.headers);
      headers.set("Cache-Control", "no-store");
      return new Response(response.body, { status: response.status, headers });
    } catch {
      return reply(503);
    }
  };
}
