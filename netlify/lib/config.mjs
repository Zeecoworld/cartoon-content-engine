// ===== Channel profile. Gemini uses this to pick ideas and write flat 2D
// cartoon history scripts. Edit name/positioning to match the real channel
// before deploying (CHANNEL_NAME overrides the name).
// The channel is a HISTORY SERIES: true, documented stories from world
// history (ancient civilizations, medieval life and Vikings, wars and
// battles, weird and dark history) acted out by fictionalised flat 2D
// cartoon characters, as vertical videos. No other niches, ever.
// NOTE: this module is also bundled into the Remotion composition (via
// worker/engine/spec.mjs), where `process` may not exist — always guard it.
const ENV = typeof process !== "undefined" && process.env ? process.env : {};
export const CHANNEL = {
  name: ENV.CHANNEL_NAME || "Cartoon History",
  positioning: "a flat 2D cartoon history series telling gripping TRUE stories from world history only — ancient civilizations, medieval life and the Vikings, famous wars and battles, and weird, dark and forgotten history from every continent — for an English-speaking global audience, acted out by fictionalised cartoon characters. Never any other niche, never a coding, how-to or lecture channel, and never legend or fiction presented as fact",
  audience: "English-speaking history fans worldwide on Facebook Reels and Instagram Reels who love a surprising, well-documented story from the past told fast and visually; they want the hook, the twist and what historians still debate, not dates to memorise or a lecture",
  style: "one narrator telling a story from history over flat 2D cartoon scenes: a scroll-stopping hook in the very first line (spoken, with a big on-screen hook title for the first ~3 seconds; NO burned-in subtitles), rising stakes, a turning point, a satisfying or honestly-debated ending. Vivid, human, plain spoken language, one idea per shot",
  avoid: ["any niche other than history", "tutorials, how-tos, tips or listicles", "coding, programming or developer topics", "tool reviews, comparisons or product news recaps", "legends, myths and conspiracy theories presented as fact", "ancient-alien and other pseudo-archaeology", "current politics, modern wars in progress and celebrity gossip", "stories that cannot be told from well-documented evidence", "invented quotes, dialogue or events", "graphic gore, injury detail or real-person likenesses", "glorifying conquerors, dictators or atrocities", "stereotyped or caricatured depictions of any people or culture", "propaganda and hate"],
};

// Shared nonfiction guardrails, embedded verbatim in the idea-generation
// prompt (generate.mjs) and the script prompt (worker/engine/script.mjs).
export const NONFICTION_GUARDRAILS = `NONFICTION RULES (non-negotiable):
- History only: every story must be a real, documented episode of world history, told from well-documented evidence (primary sources, archaeology, reputable historians). Spread stories across regions and eras: Africa, Asia, the Middle East, the Americas, Oceania and Europe — not only Europe and the US. If a story cannot be told honestly from the evidence, drop it.
- Never invent quotes, dialogue, dates, numbers, names or events. Soften anything uncertain ("around", "according to ancient writers", "historians estimate") and leave out details you are unsure of. Ancient and medieval sources are often biased or legendary: attribute them ("Roman writers claimed...") and say "legend says" when it is legend.
- Separate documented fact from legend and from genuine historical debate. Myths may only be told as myths or as debunked myths; never present legend, conspiracy theories, pseudo-archaeology (ancient aliens, lost super-civilizations) or the paranormal as fact.
- Characters are fictionalised flat cartoon figures acting the story out, never a real person's likeness, voice or signature look. Depict every people and culture respectfully: no caricature, no stereotyped features or costume.
- No graphic gore and no injury detail. Wars, massacres, slavery, genocide and persecution are told soberly and victim-respectfully: never glorify conquerors, dictators or atrocities, never mock victims, and focus on what happened, why, the turning point and what we learned.
- No claims about living people and no modern party politics: history is told as history.
- The hook lands in the first line: open in the middle of the most dramatic documented moment or pose the question the story answers. That first line is spoken and shown as a big on-screen hook title; there are NO burned-in subtitles.
- Sensitive stories carry a short, respectful content warning (see the contentWarning field) instead of graphic detail.
- Always include a "factCheckNote": the key claims (dates, numbers, names, outcomes) and the kind of sources (primary sources, museum and academic sources, reputable history publications, reference works) a human should verify before publishing.`;

// Video formats. "short" = vertical Reel; "long" = 16:9, 5 acts, custom thumbnail.
export const FORMATS = {
  short: { id: "short", label: "Short (45-75s, vertical)", minShots: 14, maxShots: 20, minSec: 45, maxSec: 75, aspect: "9:16", thumbnail: false },
  long: { id: "long", label: "Long (2-3 min, 16:9 + thumbnail)", minShots: 48, maxShots: 64, minSec: 120, maxSec: 180, aspect: "16:9", thumbnail: true, acts: ["hook", "setup", "escalation", "twist", "punchline"] },
};
export const ACTS = FORMATS.long.acts;

// Per-idea length wins, then FORMAT, then short.
// Facebook and Instagram Reels are vertical Shorts, so "long" is never
// chosen: it would have nowhere to post.
export function pickFormat(idea = {}, env = ENV) {
  return "short";
}

// ===== Niches: exactly four history niches. One definition per niche
// drives idea seeds, script guidance, staging defaults
// (environments/roles), thumbnail hooks and hashtags. =====
// environments/roles must stay inside the vocabularies in
// worker/engine/spec.mjs (contract: pyramids, temple, colosseum, castle,
// throne-room, village, battlefield, ship, war-room, trenches, library,
// market, forest, riverbank; ruler, pharaoh, soldier, knight, viking,
// legionary, general, scholar, merchant, peasant, monk, explorer, noble,
// commoner).
// thumbnailHooks: patterns to adapt, max 4 words once {placeholders} are
// filled; the first pattern is placeholder-free so it can be used as a
// safe default.
export const NICHES = [
  { id: "ancient", label: "Ancient Civilizations",
    guidance: "Documented stories from the ancient world — Egypt, Mesopotamia, Greece, Rome, Persia, India, China, Nubia, the Maya, Aztec and Inca and more. Attribute ancient writers, separate archaeology from legend, and never present pseudo-archaeology as fact.",
    hookStyle: "Open on the strangest documented moment or discovery (the tomb, the siege, the betrayal), then go back to how it began.",
    environments: ["pyramids", "temple", "colosseum", "market", "library", "throne-room", "riverbank", "battlefield"],
    roles: ["pharaoh", "ruler", "legionary", "scholar", "merchant", "soldier", "general", "peasant", "commoner", "monk"],
    thumbnailHooks: ["NOBODY EXPECTED THIS", "THE {NAME} SECRET", "{NAME} FELL OVERNIGHT"],
    hashtags: ["history", "ancienthistory", "egypt", "romanempire"],
    seeds: ["ancient Egypt true story", "Roman Empire fascinating history", "ancient Greece history story", "lost ancient city discovered", "Mesopotamia Sumer Babylon history"] },
  { id: "medieval", label: "Medieval & Vikings",
    guidance: "Documented medieval stories from every continent — Vikings, knights and crusades, the Black Death, Mali and Songhai, Mongols, Byzantium, samurai and more. Attribute chroniclers, say 'legend says' for legend, and keep violence off screen.",
    hookStyle: "Open on the moment everything turned (the raid, the siege, the plague arriving), then tell how they got there.",
    environments: ["castle", "village", "throne-room", "ship", "battlefield", "forest", "market", "library"],
    roles: ["knight", "viking", "ruler", "noble", "monk", "peasant", "soldier", "merchant", "explorer", "commoner"],
    thumbnailHooks: ["IT CHANGED EVERYTHING", "THE {NAME} RAID", "{NAME} VANISHED"],
    hashtags: ["history", "medieval", "vikings", "middleages"],
    seeds: ["Vikings true history", "medieval history strange true story", "Black Death history", "Mali Empire Mansa Musa", "Crusades history story"] },
  { id: "wars", label: "Wars & Battles",
    guidance: "Documented wars and battles told soberly: the decision, the turning point and the human story, never gore and never glorifying conquest. Cover every era and region; no wars still in progress and no modern party politics.",
    hookStyle: "Open on the single decision or moment that decided the battle, then rewind to the build-up.",
    environments: ["battlefield", "war-room", "trenches", "castle", "ship", "forest", "village", "colosseum"],
    roles: ["general", "soldier", "knight", "legionary", "viking", "ruler", "noble", "explorer", "commoner", "peasant"],
    thumbnailHooks: ["ONE DECISION DECIDED IT", "THE {NAME} GAMBLE", "OUTNUMBERED {NUMBER} TO ONE"],
    hashtags: ["history", "warhistory", "worldwar2", "battle"],
    seeds: ["World War 2 untold story", "famous battle that changed history", "World War 1 true story", "Napoleon history story", "ancient battle that changed history"] },
  { id: "dark-history", label: "Weird & Dark History",
    guidance: "Strange, forgotten and dark-but-documented history: epidemics, hoaxes, lost colonies, bizarre laws and trials, shipwrecks and scandals. Tell it tastefully with no gore, treat victims with respect, and separate documented fact from legend.",
    hookStyle: "Open on the weirdest documented detail that sounds made up, then prove it with the record.",
    environments: ["library", "village", "market", "throne-room", "castle", "ship", "forest", "riverbank"],
    roles: ["scholar", "monk", "noble", "peasant", "ruler", "merchant", "commoner", "explorer"],
    thumbnailHooks: ["THIS REALLY HAPPENED", "THE {NAME} MYSTERY", "HISTORY FORGOT {NAME}"],
    hashtags: ["history", "darkhistory", "weirdhistory", "forgottenhistory"],
    seeds: ["dark history forgotten true story", "weird history true story", "witch trials history", "strange historical event true", "lost colony vanished history"] },
];
export const NICHE_IDS = NICHES.map((n) => n.id);
export const AUTO_NICHE = "auto";
const NICHE_BY_ID = new Map(NICHES.map((n) => [n.id, n]));
const slugify = (v) => String(v ?? "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Aliases: ONLY history-adjacent names resolve. Every other old niche name
// (true crime, mysteries, science, sports, space, money, internet,
// disasters, ...) deliberately returns null from normalizeNiche, so legacy
// data can never pull this channel off history.
const NICHE_ALIASES = {
  auto: AUTO_NICHE, rotate: AUTO_NICHE, any: AUTO_NICHE, history: AUTO_NICHE, "world-history": AUTO_NICHE,
  "ancient-history": "ancient", ancient: "ancient", egypt: "ancient", rome: "ancient", roman: "ancient", greece: "ancient", greek: "ancient", pharaoh: "ancient",
  "middle-ages": "medieval", vikings: "medieval", viking: "medieval", crusades: "medieval", "medieval-history": "medieval",
  war: "wars", battle: "wars", battles: "wars", military: "wars", ww1: "wars", ww2: "wars", wwi: "wars", wwii: "wars", "world-war": "wars", "war-history": "wars",
  dark: "dark-history", weird: "dark-history", "weird-history": "dark-history", forgotten: "dark-history", strange: "dark-history", "forgotten-history": "dark-history",
};
for (const n of NICHES) NICHE_ALIASES[slugify(n.label)] = n.id;

/** Clamp any niche-ish value (id, label or alias) to a niche id, "auto", or null. */
export function normalizeNiche(v) {
  const s = slugify(v);
  if (!s) return null;
  if (NICHE_BY_ID.has(s)) return s;
  return NICHE_ALIASES[s] || null;
}
export const nicheById = (id) => NICHE_BY_ID.get(normalizeNiche(id)) || null;

// FNV-1a, same family as spec.mjs sceneSeed: stable across runs and machines.
export function nicheSeedHash(seed) {
  const s = String(seed ?? "");
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * Deterministic auto-rotation between the four niches: same seed -> same
 * niche, and never the last niche used (when known), so back-to-back
 * videos alternate between ancient, medieval, wars and dark history.
 */
export function rotateNiche({ lastNiche = null, seed = "" } = {}) {
  let i = nicheSeedHash(seed) % NICHE_IDS.length;
  if (NICHE_IDS[i] === normalizeNiche(lastNiche)) i = (i + 1) % NICHE_IDS.length;
  return NICHE_IDS[i];
}

/**
 * Resolve the concrete niche for an idea. Precedence: explicit idea niche
 * (idea.niche, then the legacy idea.pillar label), then a specific NICHE env
 * setting, then deterministic auto-rotation seeded by idea id/title/date and
 * avoiding lastNiche. Always returns a real niche id, never "auto".
 */
export function pickNiche(idea = {}, { env = ENV, lastNiche = null, seed = null, date = null } = {}) {
  for (const v of [idea?.niche, idea?.pillar]) {
    const n = normalizeNiche(v);
    if (n && n !== AUTO_NICHE) return n;
  }
  const fromEnv = normalizeNiche(env?.NICHE);
  if (fromEnv && fromEnv !== AUTO_NICHE) return fromEnv;
  const s = seed ?? idea?.id ?? idea?.title ?? date ?? new Date().toISOString().slice(0, 10);
  return rotateNiche({ lastNiche: lastNiche ?? idea?.lastNiche ?? null, seed: s });
}

/** Compact niche catalogue for prompts: id, label and one-line guidance. */
export const nicheCatalogueText = () =>
  NICHES.map((n) => `- ${n.id} (${n.label}): ${n.guidance}`).join("\n");

/** Full prompt block for one resolved niche (script + thumbnail guidance). */
export function nichePromptBlock(id) {
  const n = nicheById(id);
  if (!n) return "";
  return `Niche: ${n.id} (${n.label}). ${n.guidance}
Hook style: ${n.hookStyle}
Preferred environments: ${n.environments.join(", ")}. Preferred roles: ${n.roles.join(", ")}.
Title/thumbnail hook patterns for this niche (adapt, max 4 words on the thumbnail): ${n.thumbnailHooks.join(" | ")}.
Hashtags to draw from: ${n.hashtags.map((h) => "#" + h).join(" ")}.`;
}

// Each niche is a pillar with seed searches. Rising searches are pulled for
// a rotating seed per niche (see generate.mjs), not every seed every time.
export const PILLARS = NICHES.map((n) => ({ name: n.label, niche: n.id, seeds: n.seeds }));

export const MODIFIERS = ["", " story", " documentary", " true story"];
// Trend signals come from the US (largest English-speaking history audience),
// but the stories themselves are global (country "ALL").
export const GEOS = ["US"];
export const TREND_TIME = "today 1-m";
export const TREND_PROPERTY = "youtube";
export const TRENDING_NOW_GEOS = ["US"];
// Realtime refresh cadence: scheduled function kicks a refresh every 3h;
// the Ideas tab auto-refreshes when data is older than this.
export const TREND_REFRESH_HOURS = 3;
// Trending-now titles must look like a history story, not general news,
// sport, tech or entertainment.
export const STORY_FILTER = /\b(history|historical|ancient|medieval|middle ages|empire|dynasty|pharaoh|egypt\w*|pyramids?|mumm(y|ies)|rome|roman|gladiators?|caesar|greek|greece|athens|sparta\w*|babylon\w*|mesopotamia|sumer\w*|persian|viking\w*|knights?|crusad\w*|castles?|black death|plague|samurai|shogun|mongols?|genghis|byzantine|ottoman|mali empire|aztec|maya|mayan|inca|napoleon\w*|world war|wwi|wwii|ww2|ww1|d-day|battle of|siege of|trench\w*|civil war|revolution|archaeolog\w*|excavat\w*|unearthed|artifacts?|ruins|tomb|shipwreck|lost city|lost colony|witch trials?|pirates?|medieval|renaissance|colonial|expedition|explorers?|forgotten|dark history|weird history)\b/i;
export const TECH_FILTER = STORY_FILTER; // legacy alias name; now the history filter
export const MAX_IDEAS = 24; // one refresh, split across the four history niches

// Single narrator voice (Gemini TTS voice name). Override with TTS_VOICE.
export const NARRATOR = { voice: "Charon", style: "in a warm, confident documentary storyteller voice, clear and expressive, with natural pauses for suspense and respect for the people in the story" };

// Platforms a video can post to: Facebook Page Reels and Instagram Reels only.
// Per-idea selection wins (Ideas-tab toggles), then DEFAULT_PLATFORMS /
// AUTO_SELECT_PLATFORMS env (comma list of the two names), else both.
// Both are vertical Reels, so the long 16:9 format is never produced.
export const PLATFORMS = ["facebook", "instagram"];
export const DEFAULT_PLATFORMS = ["facebook", "instagram"];
const cleanPlatforms = (v) => [...new Set((Array.isArray(v) ? v : String(v || "").split(",")).map((p) => String(p).trim().toLowerCase()).filter((p) => PLATFORMS.includes(p)))];
export function pickPlatforms(idea = {}, env = ENV) {
  let list = cleanPlatforms(idea.platforms);
  if (!list.length) list = cleanPlatforms(env?.DEFAULT_PLATFORMS || env?.AUTO_SELECT_PLATFORMS);
  if (!list.length) list = [...DEFAULT_PLATFORMS];
  return list.length ? list : [...DEFAULT_PLATFORMS];
}
