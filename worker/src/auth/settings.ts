import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import type { Env } from "../config";

export const READ_SCOPE = "teyvat:read";
export const OWNER_SUBJECT = "owner";
export const CALLBACK_PATH = "/oauth/github/callback";
export const CHATGPT_REDIRECT = "https://chatgpt.com/connector_platform_oauth_redirect";

export interface WorkerEnv extends Env {
  TEYVAT_ENABLED?: string;
  TEYVAT_ORIGIN?: string;
  TEYVAT_CLIENT_REDIRECTS?: string;
  TEYVAT_GITHUB_CLIENT_ID?: string;
  TEYVAT_GITHUB_CLIENT_SECRET?: string;
  TEYVAT_GITHUB_OWNER_ID?: string;
  TEYVAT_GRANT_GENERATION?: string;
  OAUTH_KV?: KVNamespace;
  OAUTH_PROVIDER?: OAuthHelpers;
  TEYVAT_ADMISSION?: { limit(input: { key: string }): Promise<{ success: boolean }> };
}

export interface Settings {
  origin: string;
  resource: string;
  redirects: ReadonlySet<string>;
  githubClientId: string;
  githubClientSecret: string;
  githubOwnerId: string;
  generation: string;
}

export function workerSettings(env: WorkerEnv): Settings | null {
  const { TEYVAT_ENABLED, TEYVAT_ORIGIN, TEYVAT_GITHUB_CLIENT_ID, TEYVAT_GITHUB_CLIENT_SECRET,
    TEYVAT_GITHUB_OWNER_ID, TEYVAT_GRANT_GENERATION } = env;
  if (TEYVAT_ENABLED !== "true" || !TEYVAT_ORIGIN ||
      !TEYVAT_GITHUB_CLIENT_ID || !TEYVAT_GITHUB_CLIENT_SECRET ||
      !TEYVAT_GITHUB_OWNER_ID || !/^[1-9][0-9]*$/.test(TEYVAT_GITHUB_OWNER_ID) ||
      !TEYVAT_GRANT_GENERATION || !/^[0-9a-f]{64}$/.test(TEYVAT_GRANT_GENERATION) ||
      typeof env.OAUTH_KV?.get !== "function" || typeof env.TEYVAT_ADMISSION?.limit !== "function") {
    return null;
  }

  try {
    const origin = new URL(TEYVAT_ORIGIN);
    if (origin.protocol !== "https:" || origin.origin !== TEYVAT_ORIGIN) return null;
    const redirects = new Set((env.TEYVAT_CLIENT_REDIRECTS ?? CHATGPT_REDIRECT)
      .split(",").map(value => value.trim()));
    if (redirects.size > 8) return null;
    for (const value of redirects) {
      const url = new URL(value);
      const loopback = url.hostname === "127.0.0.1" || url.hostname === "[::1]";
      if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
          url.href !== value || url.username || url.password || url.search || url.hash) return null;
    }
    return {
      origin: origin.origin,
      resource: origin.origin + "/mcp",
      redirects,
      githubClientId: TEYVAT_GITHUB_CLIENT_ID,
      githubClientSecret: TEYVAT_GITHUB_CLIENT_SECRET,
      githubOwnerId: TEYVAT_GITHUB_OWNER_ID,
      generation: TEYVAT_GRANT_GENERATION,
    };
  } catch {
    return null;
  }
}
