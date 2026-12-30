// Overseas HoYoLAB read transport. No MCP listener or credential refresh.
const BASE = "https://sg-public-api.hoyolab.com/event/game_record/genshin/api/";
const MAX_BYTES = 4 * 1024 * 1024;
type JsonObject = Record<string, unknown>;
type Config = { uid: string; ltuid: string; ltoken: string; lang: string };
type Signer = () => Promise<string>;
const servers: Record<string, string> = {
  "6": "os_usa", "7": "os_euro", "8": "os_asia", "18": "os_asia", "9": "os_cht",
};
function object(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export class ProviderError extends Error {
  constructor(code: string) { super(code); this.name = "ProviderError"; }
}
export class HoyolabReadTransport {
  readonly #config: Readonly<Config>;
  readonly #server: string;
  readonly #sign: Signer;
  readonly #fetch: typeof fetch;
  constructor(config: Config, sign: Signer, request: typeof fetch = fetch) {
    const server = servers[config.uid.slice(0, -8)];
    if (!/^[1-9][0-9]{8,9}$/.test(config.uid) || !server ||
        !/^[0-9]+$/.test(config.ltuid) ||
        !/^[\x21-\x7e]+$/.test(config.ltoken) || /[;,\\"]/.test(config.ltoken) ||
        !/^[a-z]{2}-[a-z]{2}$/.test(config.lang)) {
      throw new ProviderError("INVALID_PROVIDER_CONFIG");
    }
    this.#config = Object.freeze({ ...config });
    this.#server = server;
    this.#sign = sign;
    this.#fetch = request;
  }
  async roster(): Promise<JsonObject> { return this.#read("character/list"); }
  async profile(): Promise<JsonObject> { return this.#read("index"); }
  async daily(): Promise<JsonObject> { return this.#read("dailyNote"); }
  async build(id: number): Promise<JsonObject> {
    if (!Number.isSafeInteger(id) || id <= 0) throw new ProviderError("INVALID_CHARACTER");
    const roster = await this.roster();
    if (!Array.isArray(roster.list) || !roster.list.every(row => object(row) && Number.isSafeInteger(row.id)))
      throw new ProviderError("INVALID_ROSTER");
    if (!roster.list.some(row => row.id === id)) throw new ProviderError("CHARACTER_NOT_OWNED");
    const result = await this.#read("character/detail", id);
    if (!Array.isArray(result.list) || result.list.length !== 1 ||
        !object(result.list[0]) || !object(result.list[0].base) || result.list[0].base.id !== id)
      throw new ProviderError("INVALID_BUILD");
    return result;
  }
  async #read(endpoint: "character/list" | "character/detail" | "index" | "dailyNote", id?: number): Promise<JsonObject> {
    const post = endpoint === "character/list" || endpoint === "character/detail";
    const payload = { role_id: Number(this.#config.uid), server: this.#server,
      ...(id === undefined ? {} : { character_ids: [id] }) };
    const url = new URL(BASE + endpoint);
    if (!post) {
      url.searchParams.set("role_id", this.#config.uid);
      url.searchParams.set("server", this.#server);
    }
    try {
      const response = await this.#fetch(url, {
        method: post ? "POST" : "GET",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
        headers: {
          "accept": "application/json",
          "content-type": "application/json",
          "cookie": "ltuid_v2=" + this.#config.ltuid + "; ltoken_v2=" + this.#config.ltoken,
          "x-rpc-app_version": "1.5.0",
          "x-rpc-client_type": "5",
          "x-rpc-language": this.#config.lang,
          "x-rpc-lang": this.#config.lang,
          "ds": await this.#sign(),
        },
        ...(post ? { body: JSON.stringify(payload) } : {}),
      });
      if (!response.ok || !response.body ||
          !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) {
        await response.body?.cancel();
        throw new Error();
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false });
      let size = 0, body = "";
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > MAX_BYTES) throw new Error();
          body += decoder.decode(chunk.value, { stream: true });
        }
        body += decoder.decode();
      } finally {
        await reader.cancel();
        reader.releaseLock();
      }
      const envelope: unknown = JSON.parse(body);
      if (!object(envelope) || envelope.retcode !== 0 || !object(envelope.data)) throw new Error();
      return envelope.data;
    } catch {
      throw new ProviderError("PROVIDER_READ_FAILED");
    }
  }
}
