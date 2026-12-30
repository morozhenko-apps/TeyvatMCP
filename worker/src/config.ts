import { HoyolabReadTransport } from "./providers/hoyolab";
import { overseasDS, Digest } from "./providers/ds";
import { ReadService } from "./service";

export interface Env {
  TEYVAT_UID: string;
  TEYVAT_LTUID: string;
  TEYVAT_LTOKEN: string;
  TEYVAT_LANG?: string;
  TEYVAT_CACHE_TTL?: string;
}
export function createReadService(env: Env, digest: Digest, request: typeof fetch = fetch): ReadService {
  try {
    if (typeof env.TEYVAT_UID !== "string" || typeof env.TEYVAT_LTUID !== "string" ||
        typeof env.TEYVAT_LTOKEN !== "string") throw new Error();
    const ttl = env.TEYVAT_CACHE_TTL ?? "60";
    if (!/^[0-9]+(?:\.[0-9]+)?$/.test(ttl)) throw new Error();
    return new ReadService(new HoyolabReadTransport({
      uid: env.TEYVAT_UID, ltuid: env.TEYVAT_LTUID, ltoken: env.TEYVAT_LTOKEN,
      lang: env.TEYVAT_LANG ?? "ru-ru",
    }, () => overseasDS(digest), request), Number(ttl));
  } catch {
    throw new Error("STARTUP_CONFIGURATION_FAILED");
  }
}
