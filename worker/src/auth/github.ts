import { boundedBody } from "../response";
import { CALLBACK_PATH, type Settings } from "./settings";

export const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function githubVerifier(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function githubSignIn(settings: Settings, state: string, verifier: string): Promise<URL> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: settings.githubClientId,
    redirect_uri: settings.origin + CALLBACK_PATH,
    state,
    scope: "",
    code_challenge: base64Url(new Uint8Array(digest)),
    code_challenge_method: "S256",
  }).toString();
  return url;
}

async function githubJson(url: string, init: RequestInit, request: typeof fetch): Promise<unknown> {
  const response = await request(url, {
    ...init,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return null;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(await boundedBody(response, 64 * 1024)));
}

export async function isGithubOwner(settings: Settings, code: string, verifier: string,
  request: typeof fetch): Promise<boolean> {
  const token: unknown = await githubJson("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: settings.githubClientId,
      client_secret: settings.githubClientSecret,
      redirect_uri: settings.origin + CALLBACK_PATH,
      code,
      code_verifier: verifier,
    }),
  }, request);
  if (!token || typeof token !== "object" || !("access_token" in token) ||
      typeof token.access_token !== "string" || !/^[A-Za-z0-9_]{1,512}$/.test(token.access_token)) {
    return false;
  }

  const user = await githubJson("https://api.github.com/user", {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token.access_token,
      "User-Agent": "TeyvatMCP",
    },
  }, request);
  return !!user && typeof user === "object" && "id" in user && typeof user.id === "number" &&
    Number.isSafeInteger(user.id) && String(user.id) === settings.githubOwnerId;
}
