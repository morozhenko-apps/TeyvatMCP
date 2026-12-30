import { ReadService } from "../service";
import { ProviderError } from "../providers/hoyolab";

const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const definitions = [
  ["get_roster", "List the configured owner's characters, levels, constellations and weapons."],
  ["get_character_build", "Read an owned character's equipment, talents, and provider-reported stats by ID."],
  ["get_daily_status", "Read resin, expedition and daily-task status without claiming rewards."],
  ["get_account", "Read the configured owner's aggregate account statistics."],
  ["get_exploration", "Read region exploration and offerings as reported by HoYoLAB."],
] as const;
export const tools = definitions.map(([name, description]) => ({
  name, description, annotations,
  inputSchema: {
    type: "object" as const,
    properties: name === "get_character_build" ? { character_id: { type: "integer", minimum: 1 } } : {},
    required: name === "get_character_build" ? ["character_id"] : [],
    additionalProperties: false,
  },
}));
const safeCodes = new Set(["INVALID_CHARACTER", "CHARACTER_NOT_OWNED", "INVALID_ROSTER",
  "INVALID_BUILD", "INVALID_PROFILE", "ACCOUNT_DATA_UNAVAILABLE", "EXPLORATION_UNAVAILABLE",
  "PROVIDER_READ_FAILED", "UNSUPPORTED_PROVIDER_DATA", "READ_BUSY"]);
export async function callTool(service: ReadService, name: string, args: unknown = {}) {
  const fail = (code: string) => ({ isError: true, content: [{ type: "text" as const, text: code }] });
  if (typeof args !== "object" || args === null || Array.isArray(args)) return fail("INVALID_ARGUMENTS");
  const input = args as Record<string, unknown>;
  if (name === "get_character_build") {
    if (Object.keys(input).length !== 1 || typeof input.character_id !== "number" ||
        !Number.isSafeInteger(input.character_id) || input.character_id <= 0) return fail("INVALID_ARGUMENTS");
  } else if (Object.keys(input).length !== 0) return fail("INVALID_ARGUMENTS");
  try {
    let result;
    switch (name) {
      case "get_roster": result = await service.roster(); break;
      case "get_character_build": result = await service.build(input.character_id as number); break;
      case "get_daily_status": result = await service.daily(); break;
      case "get_account": result = await service.account(); break;
      case "get_exploration": result = await service.exploration(); break;
      default: return fail("UNKNOWN_TOOL");
    }
    return { content: [{ type: "text" as const, text: JSON.stringify(result) }], structuredContent: result };
  } catch (error) {
    return fail(error instanceof ProviderError && safeCodes.has(error.message) ? error.message : "READ_FAILED");
  }
}
