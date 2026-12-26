// niche-test.mjs — history-only + nonfiction tests.
// Run: node worker/tools/niche-test.mjs
// Covers: exactly four history niches, non-history niches NOT resolving,
// deterministic auto-rotation across the four, environment/role clamping
// with niche defaults, factCheckNote + hookText/hookLines preservation,
// platform selection (YouTube+Facebook default, Instagram opt-in, Reels
// are vertical-only), and the nonfiction guardrails in the script prompt.
// (generate.mjs itself is not imported: it needs @netlify/blobs; its
// prompt embeds the same NONFICTION_GUARDRAILS / nicheCatalogueText
// asserted here from config.mjs.)
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  NICHES, NICHE_IDS, AUTO_NICHE, NONFICTION_GUARDRAILS, CHANNEL,
  GEOS, TRENDING_NOW_GEOS, MAX_IDEAS, STORY_FILTER, DEFAULT_PLATFORMS, PLATFORMS, pickPlatforms,
  normalizeNiche, nicheById, rotateNiche, pickNiche, nicheCatalogueText, PILLARS,
} from "../../netlify/lib/config.mjs";
import { validateSpec, ENVIRONMENTS, ROLES, EMOTIONS, POSES, PROPS, SKINS } from "../engine/spec.mjs";
import { buildScriptPrompt, parseSpec, resolveIdeaNiche, VOCAB } from "../engine/script.mjs";

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log("ok -", name); };

const EXPECTED = ["ancient", "medieval", "wars", "dark-history"];
const NOT_HISTORY = ["true-crime", "true crime", "crime", "mysteries", "mystery", "cold case", "unsolved", "science", "business", "sports",
  "geography", "biographies", "inventions", "disasters", "animals-nature", "space", "money", "internet", "exploration", "animals",
  "nature", "biography", "finance", "tech", "technology", "sport", "disaster", "cooking"];

check("exactly four history niches, fully defined", () => {
  assert.deepEqual(NICHE_IDS, EXPECTED);
  assert.equal(CHANNEL.name, process.env.CHANNEL_NAME || "Cartoon History");
  for (const n of NICHES) {
    assert.ok(n.label && n.guidance.length > 40 && n.hookStyle.length > 20, n.id);
    assert.ok(n.environments.length >= 4 && n.environments.every((e) => ENVIRONMENTS.includes(e)), n.id);
    assert.ok(n.roles.length >= 4 && n.roles.every((r) => ROLES.includes(r)), n.id);
    assert.ok(n.thumbnailHooks.length >= 3, n.id);
    assert.ok(!n.thumbnailHooks[0].includes("{"), `${n.id} first thumbnail hook must be a usable default`);
    assert.ok(n.thumbnailHooks[0].split(/\s+/).length <= 4, n.id);
    assert.ok(n.hashtags.length >= 3 && n.seeds.length >= 3, n.id);
    assert.ok(n.hashtags.includes("history"), `${n.id} tagged #history`);
  }
  assert.deepEqual(PILLARS.map((p) => p.niche), EXPECTED);
  for (const id of EXPECTED) assert.ok(nicheCatalogueText().includes(id), id);
  for (const old of NOT_HISTORY) assert.ok(!nicheCatalogueText().includes(`- ${old} (`), old);
});

check("contract vocabularies: environments/roles/emotions/poses/props/skins", () => {
  assert.deepEqual(ENVIRONMENTS, ["pyramids", "temple", "colosseum", "castle", "throne-room", "village", "battlefield", "ship", "war-room", "trenches", "library", "market", "forest", "riverbank"]);
  assert.deepEqual(ROLES, ["ruler", "pharaoh", "soldier", "knight", "viking", "legionary", "general", "scholar", "merchant", "peasant", "monk", "explorer", "noble", "commoner"]);
  for (const e of ["worried", "determined", "suspicious", "relieved"]) assert.ok(EMOTIONS.includes(e), e);
  for (const p of ["search", "write", "cheer"]) assert.ok(POSES.includes(p), p);
  for (const p of ["hide", "type"]) assert.ok(!POSES.includes(p), `${p} is anachronistic`);
  assert.deepEqual(PROPS, ["sword", "shield", "scroll", "torch", "spear", "telescope", "map", "money-bag", "goblet", "quill", "banner", "key"]);
  assert.deepEqual(SKINS, ["light", "tan", "brown", "dark"]);
  // Prompt vocab mirrors spec vocab exactly.
  assert.deepEqual(VOCAB.environment, ENVIRONMENTS);
  assert.deepEqual(VOCAB.role, ROLES);
  assert.deepEqual(VOCAB.emotion, EMOTIONS);
  assert.deepEqual(VOCAB.pose, POSES);
  assert.deepEqual(VOCAB.prop, PROPS);
  assert.deepEqual(VOCAB.skin, SKINS);
  const s = validateSpec({ niche: "ancient", shots: [{ narration: "One tomb.", environment: "pyramids", characters: [{ role: "pharaoh", emotion: "suspicious", pose: "search", prop: "torch", skin: "brown" }] }] });
  assert.equal(s.shots[0].environment, "pyramids");
  assert.equal(s.shots[0].characters[0].role, "pharaoh");
  assert.equal(s.shots[0].characters[0].prop, "torch");
  assert.equal(s.shots[0].characters[0].skin, "brown");
});

check("normalizeNiche: history aliases resolve, everything else does NOT", () => {
  assert.equal(normalizeNiche("ancient"), "ancient");
  assert.equal(normalizeNiche("Ancient Civilizations"), "ancient");
  assert.equal(normalizeNiche("egypt"), "ancient");
  assert.equal(normalizeNiche("Medieval & Vikings"), "medieval");
  assert.equal(normalizeNiche("vikings"), "medieval");
  assert.equal(normalizeNiche("Wars & Battles"), "wars");
  assert.equal(normalizeNiche("ww2"), "wars");
  assert.equal(normalizeNiche("battle"), "wars");
  assert.equal(normalizeNiche("Weird & Dark History"), "dark-history");
  assert.equal(normalizeNiche("weird"), "dark-history");
  assert.equal(normalizeNiche("AUTO"), AUTO_NICHE);
  assert.equal(normalizeNiche("history"), AUTO_NICHE);
  for (const old of NOT_HISTORY) assert.equal(normalizeNiche(old), null, old);
  assert.equal(normalizeNiche(""), null);
  assert.equal(normalizeNiche(undefined), null);
  assert.equal(nicheById("Wars & Battles").id, "wars");
  assert.equal(nicheById("true-crime"), null);
});

check("auto-rotation spreads across the four niches, deterministic, never repeats last", () => {
  assert.equal(rotateNiche({ seed: "2026-12-20::Some Story" }), rotateNiche({ seed: "2026-12-20::Some Story" }));
  for (const last of EXPECTED) {
    for (const seed of ["a", "b", "2026-12-20", "idea-42", "The Fall of Rome"]) {
      assert.notEqual(rotateNiche({ lastNiche: last, seed }), last, `${last}/${seed}`);
      assert.ok(EXPECTED.includes(rotateNiche({ lastNiche: last, seed })));
    }
  }
  const spread = new Set(Array.from({ length: 80 }, (_, i) => rotateNiche({ seed: `idea-${i}` })));
  assert.deepEqual([...spread].sort(), [...EXPECTED].sort()); // all four in play, nothing else
});

check("pickNiche precedence: idea niche > pillar label > NICHE env > rotation", () => {
  assert.equal(pickNiche({ niche: "wars", pillar: "Medieval & Vikings" }, { env: {} }), "wars");
  assert.equal(pickNiche({ pillar: "Medieval & Vikings" }, { env: {} }), "medieval");
  assert.equal(pickNiche({ niche: "true-crime", title: "T" }, { env: {} }), rotateNiche({ seed: "T" })); // non-history ignored
  assert.equal(pickNiche({ niche: "auto", title: "T" }, { env: { NICHE: "cooking" } }), rotateNiche({ seed: "T" })); // invalid env ignored
  assert.equal(pickNiche({ title: "T" }, { env: { NICHE: "vikings" } }), "medieval");
  const auto = pickNiche({ niche: "auto", id: "abc", lastNiche: "ancient" }, { env: {} });
  assert.ok(EXPECTED.includes(auto) && auto !== "ancient");
  assert.equal(resolveIdeaNiche({ niche: "egypt" }), "ancient");
});

check("validateSpec clamps niche, resolves auto, preserves factCheckNote + hook", () => {
  const note = "Verify the year 9 date and legion count against Roman and archaeological sources.";
  const s = validateSpec({ title: "T", niche: "Ancient Civilizations", factCheckNote: note, hookText: "Three legions vanished in a forest", shots: [{ narration: "One legion." }] });
  assert.equal(s.niche, "ancient");
  assert.equal(s.factCheckNote, note);
  assert.ok(s.hookText && /VANISHED/.test(s.hookText), s.hookText);
  assert.ok(Array.isArray(s.hookLines) && s.hookLines.length >= 1 && s.hookLines.length <= 3, JSON.stringify(s.hookLines));
  assert.equal(validateSpec({ niche: "true-crime", shots: [] }).niche, null);
  const a1 = validateSpec({ title: "Same Title", niche: "auto", lastNiche: "wars", shots: [] });
  const a2 = validateSpec({ title: "Same Title", niche: "auto", lastNiche: "wars", shots: [] });
  assert.ok(EXPECTED.includes(a1.niche) && a1.niche !== "wars");
  assert.equal(a1.niche, a2.niche);
  const bare = validateSpec({ title: "The Lost City", shots: [{ narration: "Nobody found it for a thousand years." }] });
  assert.ok(bare.hookText.length > 0 && bare.hookLines.length >= 1);
  assert.ok(validateSpec({ factCheckNote: "x".repeat(900), shots: [] }).factCheckNote.length <= 600);
});

check("niche defaults fill invalid environment/role; legacy defaults without niche", () => {
  const ancient = validateSpec({ niche: "ancient", shots: [{ narration: "x", environment: "moon", characters: [{ role: "wizard" }] }] });
  assert.equal(ancient.shots[0].environment, "pyramids");
  assert.equal(ancient.shots[0].characters[0].role, "pharaoh");
  const dark = validateSpec({ niche: "dark-history", shots: [{ narration: "x", characters: [{}] }] });
  assert.equal(dark.shots[0].environment, "library");
  assert.equal(dark.shots[0].characters[0].role, "scholar");
  const off = validateSpec({ niche: "medieval", shots: [{ narration: "x", environment: "pyramids", characters: [{ role: "pharaoh" }] }] });
  assert.equal(off.shots[0].environment, "pyramids"); // valid vocabulary value kept even off-niche
  assert.equal(off.shots[0].characters[0].role, "pharaoh");
  const legacy = validateSpec({ shots: [{ narration: "x", environment: "moon", characters: [{ role: "wizard" }] }] });
  assert.equal(legacy.shots[0].environment, "village");
  assert.equal(legacy.shots[0].characters[0].role, "commoner");
  for (const n of NICHES) {
    const s = validateSpec({ niche: n.id, shots: [{ narration: "x", characters: [{}] }] });
    assert.ok(s.hashtags.length >= 3, `${n.id} hashtags default from niche`);
    assert.ok(s.thumbnail.text.split(/\s+/).length <= 4, n.id);
  }
});

check("geos, story filter, platforms (YouTube+Facebook default, Instagram opt-in, vertical only)", () => {
  assert.deepEqual(GEOS, ["US"]);
  assert.deepEqual(TRENDING_NOW_GEOS, ["US"]);
  assert.equal(MAX_IDEAS, 24);
  assert.deepEqual(PLATFORMS, ["facebook", "instagram"]);
  assert.deepEqual(DEFAULT_PLATFORMS, ["facebook", "instagram"]);
  for (const t of ["Archaeologists unearthed a Viking ship", "The Battle of Hastings explained", "Ancient Egypt tomb discovered", "The Black Death in medieval Europe", "World War II codebreakers"])
    assert.ok(STORY_FILTER.test(t), t);
  for (const t of ["Local team wins championship final", "New smartphone launch announced", "Stock market rally continues", "Man arrested after bank heist"])
    assert.ok(!STORY_FILTER.test(t), t);
  assert.deepEqual(pickPlatforms({}, {}), ["facebook", "instagram"]);
  assert.deepEqual(pickPlatforms({}, { DEFAULT_PLATFORMS: "facebook,instagram" }), ["facebook", "instagram"]);
  assert.deepEqual(pickPlatforms({ platforms: ["instagram"] }, {}), ["instagram"]);
  assert.deepEqual(pickPlatforms({ length: "long" }, {}), ["facebook", "instagram"]); // always vertical Reels
});

check("script prompt: guardrails + niche + hook-first + NO subtitles + history vocab", () => {
  for (const phrase of ["documented", "Never invent quotes", "fictionalised flat cartoon", "never a real person's likeness",
    "No graphic gore", "victim-respectfully", "factCheckNote", "hook lands in the first line",
    "NO burned-in subtitles", "Separate documented fact from legend", "pseudo-archaeology"]) {
    assert.ok(NONFICTION_GUARDRAILS.includes(phrase), phrase);
  }
  const p = buildScriptPrompt({ title: "The Lost Legion", hook: "Three legions vanished.", niche: "ancient" }, "short");
  assert.ok(p.includes(NONFICTION_GUARDRAILS));
  assert.match(p, /Niche: ancient \(Ancient Civilizations\)/);
  assert.match(p, /victim-respectfully/);
  assert.match(p, /NOBODY EXPECTED THIS/);
  assert.match(p, /"niche": "ancient"/);
  assert.match(p, /"factCheckNote": REQUIRED/);
  assert.match(p, /"hookText":/);
  assert.match(p, /"hookLines":/);
  assert.match(p, /"contentWarning":/);
  assert.match(p, /"skin":/);
  assert.match(p, /shot 1 is a dramatic visual/);
  assert.match(p, /NO burned-in subtitles or captions/);
  assert.doesNotMatch(p, /stick|chibi|true crime|detective/i);
  assert.match(p, /pyramids, temple, colosseum, castle, throne-room, village, battlefield, ship, war-room, trenches, library, market, forest, riverbank/);
  assert.match(p, /ruler, pharaoh, soldier, knight, viking, legionary, general, scholar, merchant, peasant, monk, explorer, noble, commoner/);
  assert.match(p, /light, tan, brown, dark/);
  const d = buildScriptPrompt({ title: "The Dancing Plague", niche: "dark-history" }, "long");
  assert.match(d, /Niche: dark-history/);
  assert.match(d, /hook -> setup -> escalation -> twist -> punchline/);
  const auto1 = buildScriptPrompt({ title: "Some Story", niche: "auto" }, "short");
  const auto2 = buildScriptPrompt({ title: "Some Story", niche: "auto" }, "short");
  assert.equal(auto1, auto2);
  assert.match(auto1, /"niche": "(ancient|medieval|wars|dark-history)"/);
});

check("parseSpec preserves niche + factCheckNote + hookText/hookLines + skin", () => {
  const raw = {
    title: "T", niche: "wars", factCheckNote: "Verify troop numbers against modern historians.",
    hookText: "One decision won the battle", hookLines: ["One decision", "won the battle"],
    contentWarning: "Content note: war story told without graphic detail.",
    shots: [{ narration: "The general waited.", environment: "battlefield", characters: [{ role: "general", pose: "search", prop: "torch", skin: "tan" }] }],
    caption: "c", hashtags: ["history"], thumbnail: { text: "ONE DECISION", emotion: "worried", accent: "red" },
  };
  const s = parseSpec(raw, "short", validateSpec);
  assert.equal(s.niche, "wars");
  assert.match(s.factCheckNote, /troop numbers/);
  assert.ok(s.hookText.length > 0 && s.hookLines.length >= 1);
  assert.match(s.contentWarning, /without graphic detail/);
  assert.equal(s.shots[0].characters[0].role, "general");
  assert.equal(s.shots[0].characters[0].skin, "tan");
});

check("no caption rendering reference in the composition (grep)", () => {
  const root = new URL("../remotion/Root.jsx", import.meta.url);
  const src = fs.readFileSync(root, "utf8");
  assert.doesNotMatch(src, /Captions/);
  const dir = new URL("../remotion/", import.meta.url);
  const imports = [...src.matchAll(/from\s+["']\.\/([^"']+)["']/g)].map((m) => m[1]);
  assert.ok(imports.length >= 1, "Root imports compositions");
  for (const name of imports) {
    const text = fs.readFileSync(new URL(name, dir), "utf8");
    assert.doesNotMatch(text, /Captions/, name);
  }
  const run = fs.readFileSync(new URL("../run.mjs", import.meta.url), "utf8");
  assert.match(run, /captions: false/);
  assert.doesNotMatch(run, /process\.env\.CAPTIONS/);
  assert.match(run, /id: "HistoryStory"/);
});

console.log(`\n${passed} niche checks passed.`);
