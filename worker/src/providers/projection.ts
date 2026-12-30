type Data = Record<string, unknown>;
type Project = (value: unknown) => unknown;

export function isObject(value: unknown): value is Data {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function select(data: Data, keys: readonly string[]): Data {
  return Object.fromEntries(keys.filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]]));
}

function scalar(value: unknown) {
  return value === null || typeof value === "string" || typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value)) ? value : undefined;
}

function fields(names: string, children: Record<string, Project> = {}): Project {
  const keys = names.split(" ").filter(Boolean);
  return value => {
    if (!isObject(value)) return value === null ? null : undefined;
    const result: Data = {};
    for (const key of keys) {
      if (!Object.hasOwn(value, key)) continue;
      const item = scalar(value[key]);
      if (item !== undefined) result[key] = item;
    }
    for (const [key, project] of Object.entries(children)) {
      if (!Object.hasOwn(value, key)) continue;
      const item = project(value[key]);
      if (item !== undefined) result[key] = item;
    }
    return result;
  };
}

function rows(project: Project): Project {
  return value => Array.isArray(value) ? value.map(project).filter(row => row !== undefined && row !== null) : undefined;
}

const characterFields = "id name element rarity level fetter actived_constellation_num weapon_type";
const weaponFields = "id name rarity level type affix_level promote_level";
const propertyInfo = fields("property_type name filter_name");
const stat = fields("property_type property_id id base add final value times", { info: propertyInfo });
const set = fields("id name", { affixes: rows(fields("activation_number effect enabled")) });
const character = fields(characterFields);
const weapon = fields(weaponFields, { main_property: stat, sub_property: stat });
export const rosterRow = fields(characterFields, { weapon: fields(weaponFields) });
export const buildRow = fields("", {
  base: character,
  weapon,
  relics: rows(fields("id name pos_name pos rarity level", {
    set, main_property: stat, sub_property_list: rows(stat),
  })),
  skills: rows(fields("skill_id skill_type name level desc is_unlock", {
    skill_affix_list: rows(fields("name value")),
  })),
  constellations: rows(fields("id pos name effect is_actived")),
  selected_properties: rows(stat),
  base_properties: rows(stat),
  extra_properties: rows(stat),
  element_properties: rows(stat),
});

export function propertyMap(value: unknown) {
  return isObject(value) ? Object.fromEntries(Object.entries(value)
    .filter(([key, data]) => /^[0-9]{1,10}$/.test(key) && isObject(data))
    .map(([key, data]) => [key, propertyInfo(data)])) : null;
}

const overview = fields("level");
const stats = fields(
  "achievement_number active_day_number avatar_number spiral_abyss anemoculus_number geoculus_number " +
  "dendroculus_number electroculus_number hydroculus_number pyroculus_number moonoculus_number " +
  "iceculus_number common_chest_number exquisite_chest_number precious_chest_number luxurious_chest_number " +
  "magic_chest_number way_point_number domain_number full_fetter_avatar_num", {
    role_combat: fields("is_unlock max_round_id has_data has_detail_data"),
    hard_challenge: fields("difficulty name has_data is_unlock"),
  },
);
const exploration = rows(fields("id parent_id name exploration_percentage type level", {
  offerings: rows(fields("name level")),
  boss_list: rows(fields("name kill_num")),
  area_exploration_list: rows(fields("name exploration_percentage")),
  natan_reputation: fields("", { tribal_list: rows(fields("name id level")) }),
}));
const teapotRow = fields("level visit_num comfort_num item_num comfort_level_name name", {
  realms: rows(fields("name")),
});
export function profileData(raw: Data): Data {
  return {
    ...(isObject(raw.role) ? { info: overview(raw.role) } : {}),
    ...(isObject(raw.stats) ? { stats: stats(raw.stats) } : {}),
    ...(Array.isArray(raw.world_explorations) ? { explorations: exploration(raw.world_explorations) } : {}),
    ...(Object.hasOwn(raw, "homes") ?
      { teapot: Array.isArray(raw.homes) ? rows(teapotRow)(raw.homes) : teapotRow(raw.homes) } : {}),
  };
}

const daily = fields(
  "current_resin max_resin resin_recovery_time finished_task_num total_task_num is_extra_task_reward_received " +
  "current_expedition_num max_expedition_num current_home_coin max_home_coin home_coin_recovery_time " +
  "remain_resin_discount_num resin_discount_num_limit", {
    expeditions: rows(fields("status remained_time")),
    transformer: fields("obtained", { recovery_time: fields("Day Hour Minute Second reached") }),
  },
);

export function dailyData(raw: Data): Data {
  const data = daily(raw) as Data;
  if (Object.hasOwn(data, "finished_task_num")) data.completed_commissions = data.finished_task_num;
  return data;
}
