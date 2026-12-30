import { OAuthError, OAuthProvider, type OAuthProviderOptions, type OAuthResourceContext } from "@cloudflare/workers-oauth-provider";
import { authorization } from "./auth/authorization";
import { CALLBACK_PATH, OWNER_SUBJECT, READ_SCOPE, workerSettings, type Settings, type WorkerEnv } from "./auth/settings";
import { createReadService } from "./config";
import { protectedMcp } from "./mcp/http";
import { statelessMcp } from "./mcp/protocol";
import { projectPage } from "./project";
import { BodyLimitError, boundedBody, failure, noStore } from "./response";

const rateLimited = new Set(["/authorize", CALLBACK_PATH, "/token", "/register", "/mcp"]);
const publicMetadata = new Set([
  "/.well-known/oauth-authorization-server",
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-protected-resource/mcp",
]);

function hasGeneration(value: unknown, generation: string): boolean {
  return !!value && typeof value === "object" && "generation" in value && value.generation === generation;
}

function oauthOptions(settings: Settings, upstream: typeof fetch): OAuthProviderOptions<WorkerEnv> {
  return {
    apiRoute: "/mcp",
    authorizeEndpoint: "/authorize",
    tokenEndpoint: "/token",
    clientRegistrationEndpoint: "/register",
    accessTokenTTL: 15 * 60,
    refreshTokenTTL: 7 * 24 * 60 * 60,
    clientRegistrationTTL: 30 * 24 * 60 * 60,
    clientIdMetadataDocumentEnabled: false,
    scopesSupported: [READ_SCOPE],
    requiredScopes: [READ_SCOPE],
    resourceMetadata: { resource: settings.resource, authorization_servers: [settings.origin] },
    clientRegistrationCallback({ clientMetadata }) {
      const redirects = clientMetadata.redirect_uris;
      if (!Array.isArray(redirects) || redirects.length !== 1 || !settings.redirects.has(redirects[0]) ||
          clientMetadata.token_endpoint_auth_method !== "none") return { code: "invalid_client_metadata" };
    },
    tokenExchangeCallback({ userId, resource, requestedScope, props }) {
      if (userId !== OWNER_SUBJECT || resource !== settings.resource || requestedScope.length !== 1 ||
          requestedScope[0] !== READ_SCOPE || !hasGeneration(props, settings.generation)) {
        throw new OAuthError("invalid_grant", { description: "Authorization is no longer valid" });
      }
    },
    onError({ status, code, headers }) {
      return Response.json({ error: code }, { status, headers });
    },
    defaultHandler: {
      async fetch(request, env) {
        return env.OAUTH_PROVIDER
          ? authorization(settings, request, env.OAUTH_PROVIDER, upstream)
          : failure(503);
      },
    },
    apiHandler: {
      async fetch(request, env, context) {
        const { auth, props } = context as OAuthResourceContext<unknown>;
        if (!auth || !hasGeneration(props, settings.generation)) {
          return failure(401, {
            "WWW-Authenticate": `Bearer error="invalid_token", resource_metadata="${settings.origin}/.well-known/oauth-protected-resource/mcp"`,
          });
        }
        const handler = protectedMcp(
          { subject: OWNER_SUBJECT, resource: settings.resource },
          async () => ({
            subject: auth.userId ?? "",
            resource: auth.audience,
            scopes: auth.scope,
            expiresAt: auth.expiresAt ?? 0,
          }),
          () => createReadService(env, data => crypto.subtle.digest("MD5", data), upstream),
          statelessMcp,
        );
        return handler(request);
      },
    },
  };
}

export function createWorker(upstream: typeof fetch = (input, init) => fetch(input, init)) {
  return {
    async fetch(request: Request, env?: WorkerEnv, context?: ExecutionContext): Promise<Response> {
      const { origin, pathname, search } = new URL(request.url);
      if (pathname === "/") return projectPage(request);
      if (!env || !context) return failure(503);
      const settings = workerSettings(env);
      if (!settings) return failure(503);
      if (origin !== settings.origin || (!rateLimited.has(pathname) && !publicMetadata.has(pathname))) {
        return failure(404);
      }
      if (pathname === "/mcp" && search) return failure(404);

      const browserOrigin = request.headers.get("Origin");
      if (pathname === "/mcp" && browserOrigin !== null && browserOrigin !== origin) return failure(403);
      if (request.url.length > 4096) return failure(414);
      try {
        if (rateLimited.has(pathname)) {
          const key = request.headers.get("CF-Connecting-IP") ?? "unknown";
          if (!(await env.TEYVAT_ADMISSION!.limit({ key: pathname + ":" + key })).success) {
            return failure(429, { "Retry-After": "60" });
          }
        }
        if (pathname !== "/mcp" && request.method === "POST") {
          request = new Request(request, { body: await boundedBody(request, 32 * 1024) });
        }
        const provider = new OAuthProvider(oauthOptions(settings, upstream));
        return noStore(await provider.fetch(request, { ...env, OAUTH_PROVIDER: undefined }, context));
      } catch (error) {
        return failure(error instanceof BodyLimitError ? 413 : 503);
      }
    },
  };
}

export default createWorker();
