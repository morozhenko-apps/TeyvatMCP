import { AuthorizationError, type AuthRequest, type OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import { failure } from "../response";
import { GITHUB_AUTHORIZE_URL, githubSignIn, githubVerifier, isGithubOwner } from "./github";
import { CALLBACK_PATH, OWNER_SUBJECT, READ_SCOPE, type Settings } from "./settings";

interface UpstreamState {
  verifier: string;
  generation: string;
}

function allowed(settings: Settings, auth: AuthRequest): boolean {
  return auth.issuer === settings.origin && auth.resource === settings.resource &&
    settings.redirects.has(auth.redirectUri) && auth.responseType === "code" &&
    auth.codeChallengeMethod === "S256" && /^[A-Za-z0-9_-]{43}$/.test(auth.codeChallenge ?? "") &&
    !!auth.state && auth.scope.includes(READ_SCOPE) &&
    auth.scope.every(scope => scope === READ_SCOPE || scope === "offline_access");
}

function safeLocation(settings: Settings, auth: AuthRequest, location: string | null, kind: "code" | "error"): boolean {
  if (!location || !allowed(settings, auth)) return false;
  const url = new URL(location);
  const values = url.searchParams;
  return !url.username && !url.password && !url.hash && settings.redirects.has(url.origin + url.pathname) &&
    url.origin + url.pathname === auth.redirectUri &&
    values.getAll("iss").length === 1 && values.get("iss") === settings.origin &&
    values.getAll("state").length === 1 && values.get("state") === auth.state &&
    values.getAll(kind).length === 1 && !!values.get(kind) &&
    !values.has(kind === "code" ? "error" : "code");
}

function redirect(location: string, headers: Headers, status = 302): Response {
  headers.set("Location", location);
  headers.set("Referrer-Policy", "no-referrer");
  return new Response(null, { status, headers });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => "&#" + character.charCodeAt(0) + ";");
}

async function consentPage(settings: Settings, request: Request, oauth: OAuthHelpers): Promise<Response> {
  const auth = await oauth.parseAuthRequest(request);
  if (!allowed(settings, auth)) return failure(403);
  const details = await oauth.describeConsent(auth);
  const consent = await oauth.beginConsent(auth);
  consent.headers.set("Content-Type", "text/html; charset=utf-8");
  consent.headers.set("Referrer-Policy", "strict-origin");
  consent.headers.set("X-Content-Type-Options", "nosniff");
  const callbackOrigin = new URL(auth.redirectUri).origin;
  consent.headers.set("Content-Security-Policy",
    `default-src 'none'; frame-ancestors 'none'; form-action 'self' ${GITHUB_AUTHORIZE_URL} ${callbackOrigin}; base-uri 'none'`);
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Connect to TeyvatMCP</title><h1>Connect to TeyvatMCP</h1>
    <p>Client name (provided by the client): ${escapeHtml(details.clientName)}</p>
    <p>Redirect host: ${escapeHtml(new URL(auth.redirectUri).hostname)}</p>
    <p>Allow read-only access (${READ_SCOPE}) to your Genshin Impact account data.</p>
    <form method="post" action="/authorize">
    <input type="hidden" name="handle" value="${escapeHtml(consent.handle)}">
    <button name="decision" value="approve">Continue with GitHub</button>
    <button name="decision" value="deny">Deny</button></form></html>`, { headers: consent.headers });
}

async function consentDecision(settings: Settings, request: Request, oauth: OAuthHelpers): Promise<Response> {
  if (request.headers.get("Origin") !== settings.origin) return failure(403);
  if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(request.headers.get("Content-Type") ?? "")) {
    return failure(415);
  }
  const form = new URLSearchParams(await request.text());
  const handles = form.getAll("handle");
  const decisions = form.getAll("decision");
  const [handle] = handles;
  const [decision] = decisions;
  if (handles.length !== 1 || typeof handle !== "string" || decisions.length !== 1) return failure(400);

  if (decision === "deny") {
    const denied = await oauth.denyConsent(request, handle);
    const location = denied.headers.get("Location");
    return location && safeLocation(settings, denied.request, location, "error")
      ? redirect(location, denied.headers, 303) : failure(403);
  }
  if (decision !== "approve") return failure(400);

  const approved = await oauth.approveConsent(request, handle, { scope: [READ_SCOPE] });
  if (!allowed(settings, approved.request)) return failure(403);
  const verifier = githubVerifier();
  const upstream = await oauth.beginUpstream(approved.request, {
    data: { verifier, generation: settings.generation } satisfies UpstreamState,
    headers: approved.headers,
  });
  const signIn = await githubSignIn(settings, upstream.state, verifier);
  return redirect(signIn.href, upstream.headers, 303);
}

async function githubCallback(settings: Settings, request: Request, oauth: OAuthHelpers,
  upstreamFetch: typeof fetch): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const [code] = query.getAll("code");
  if (query.getAll("code").length !== 1 || !code || !/^[A-Za-z0-9_-]{1,256}$/.test(code) ||
      query.getAll("state").length !== 1 || !query.get("state") || query.has("error")) return failure(400);

  const upstream = await oauth.finishUpstream<UpstreamState>(request);
  if (!allowed(settings, upstream.request) || upstream.data?.generation !== settings.generation ||
      !/^[A-Za-z0-9_-]{43}$/.test(upstream.data.verifier) ||
      !await isGithubOwner(settings, code, upstream.data.verifier, upstreamFetch)) return failure(403);

  const grant = await oauth.completeAuthorization({
    request: upstream.request,
    userId: OWNER_SUBJECT,
    scope: [READ_SCOPE],
    metadata: {},
    props: { generation: settings.generation },
  });
  return safeLocation(settings, upstream.request, grant.redirectTo, "code")
    ? redirect(grant.redirectTo, upstream.headers) : failure(403);
}

export async function authorization(settings: Settings, request: Request, oauth: OAuthHelpers,
  upstreamFetch: typeof fetch): Promise<Response> {
  const path = new URL(request.url).pathname;
  try {
    if (path === "/authorize" && request.method === "GET") return await consentPage(settings, request, oauth);
    if (path === "/authorize" && request.method === "POST") return await consentDecision(settings, request, oauth);
    if (path === CALLBACK_PATH && request.method === "GET") return await githubCallback(settings, request, oauth, upstreamFetch);
    return failure(405);
  } catch (error) {
    return failure(error instanceof AuthorizationError ? 400 : 503);
  }
}
