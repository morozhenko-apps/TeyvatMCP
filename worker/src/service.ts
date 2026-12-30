import { ProviderError } from "./providers/hoyolab";

type Data = Record<string, unknown>;
interface Provider {
  roster(): Promise<Data>;
  build(id: number): Promise<Data>;
  profile(): Promise<Data>;
  daily(): Promise<Data>;
}
type Envelope = { source: "HoYoLAB"; fetched_at: string; cached: boolean; data: Data };
const isObject = (v: unknown): v is Data => typeof v === "object" && v !== null && !Array.isArray(v);
const select = (v: Data, keys: string[]): Data => Object.fromEntries(keys.filter(k => Object.hasOwn(v, k)).map(k => [k, v[k]]));
export class ReadService {
  private cache = new Map<string, { expires: number; value: Envelope }>();
  private pending = new Map<string, Promise<Envelope>>();
  constructor(private readonly provider: Provider, private readonly ttl = 60,
              private readonly clock = () => performance.now()) {
    if (!Number.isFinite(ttl) || ttl < 0 || ttl > 600) throw new ProviderError("INVALID_CACHE_TTL");
  }
  private async read(key: string, load: () => Promise<Data>): Promise<Envelope> {
    const entry = this.cache.get(key);
    if (entry && this.clock() < entry.expires) {
      this.cache.delete(key);
      this.cache.set(key, entry);
      return { ...structuredClone(entry.value), cached: true };
    }
    this.cache.delete(key);
    const existing = this.pending.get(key);
    if (existing) return structuredClone(await existing);
    if (this.pending.size >= 8) throw new ProviderError("READ_BUSY");
    const task = (async (): Promise<Envelope> => {
      const data = await load();
      const value: Envelope = { source: "HoYoLAB", fetched_at: new Date().toISOString(), cached: false, data: structuredClone(data) };
      if (this.ttl > 0) {
        this.cache.set(key, { expires: this.clock() + this.ttl * 1000, value });
        while (this.cache.size > 64) {
          const oldest = this.cache.keys().next();
          if (!oldest.done) this.cache.delete(oldest.value);
        }
      }
      return value;
    })();
    this.pending.set(key, task);
    try { return structuredClone(await task); }
    finally { this.pending.delete(key); }
  }
  roster(): Promise<Envelope> {
    return this.read("roster", async () => {
      const raw = await this.provider.roster();
      if (!Array.isArray(raw.list) || !raw.list.every(row => isObject(row) && Number.isSafeInteger(row.id)))
        throw new ProviderError("INVALID_ROSTER");
      return { count: raw.list.length, characters: raw.list };
    });
  }
  async build(id: number): Promise<Envelope> {
    if (!Number.isSafeInteger(id) || id <= 0) throw new ProviderError("INVALID_CHARACTER");
    const roster = await this.roster();
    const rows = roster.data.characters;
    if (!Array.isArray(rows) || !rows.some(row => isObject(row) && row.id === id))
      throw new ProviderError("CHARACTER_NOT_OWNED");
    return this.read("build:" + id, async () => {
      const raw = await this.provider.build(id);
      const row = Array.isArray(raw.list) && raw.list.length === 1 ? raw.list[0] : null;
      if (!isObject(row) || !isObject(row.base) || row.base.id !== id)
        throw new ProviderError("INVALID_BUILD");
      return { character: select(row, ["base", "weapon", "relics", "skills", "constellations",
        "selected_properties", "base_properties", "extra_properties", "element_properties"]),
        property_map: raw.property_map ?? null };
    });
  }
  daily(): Promise<Envelope> {
    return this.read("daily", async () => {
      const raw = await this.provider.daily();
      // Preserve provider units until model parity is established.
      const data = select(raw, ["current_resin", "max_resin", "resin_recovery_time",
        "finished_task_num", "total_task_num", "is_extra_task_reward_received",
        "current_expedition_num", "max_expedition_num", "expeditions",
        "current_home_coin", "max_home_coin", "home_coin_recovery_time",
        "remain_resin_discount_num", "resin_discount_num_limit"]);
      if (Object.hasOwn(data, "finished_task_num")) data.completed_commissions = data.finished_task_num;
      return data;
    });
  }
  private profile(): Promise<Envelope> {
    return this.read("profile", async () => {
      const raw = await this.provider.profile();
      const result: Data = {};
      for (const [from, to] of [["role", "info"], ["stats", "stats"], ["world_explorations", "explorations"], ["homes", "teapot"]]) {
        if (Object.hasOwn(raw, from)) result[to] = raw[from];
      }
      return result;
    });
  }
  async account(): Promise<Envelope> {
    const result = await this.profile();
    if (!isObject(result.data.stats)) throw new ProviderError("ACCOUNT_DATA_UNAVAILABLE");
    return { ...result, data: select(result.data, ["info", "stats", "teapot"]) };
  }
  async exploration(): Promise<Envelope> {
    const result = await this.profile();
    if (!Array.isArray(result.data.explorations)) throw new ProviderError("EXPLORATION_UNAVAILABLE");
    return { ...result, data: select(result.data, ["explorations"]) };
  }
}
