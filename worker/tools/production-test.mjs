// Production-pack tests: subtitle FILE (never burned in), descriptions,
// warnings, hook frame,
// duplicate guard, failure alerts. Pure logic, no network.
// Run: node worker/tools/production-test.mjs
import assert from "node:assert/strict";
import { noDashes, cleanDescriptions } from "../../netlify/lib/production.mjs";
import { pickAutoRetry, retryPatch } from "../../netlify/lib/auto-retry.mjs";
import { stripSpecDashes } from "../engine/script.mjs";
import {
  buildSrt, buildVtt, subtitleCues, captionLines, buildDescriptions,
  pinnedCommentText, contentWarning, hookFrameText, COVER_TIMESTAMP_MS,
  contentFingerprint, findDuplicate, itemAlerts,
} from "../../netlify/lib/production.mjs";

let passed = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { passed++; console.log("ok -", name); });

const shots = [
  { narration: "The door had been sealed for three thousand years.", start: 0, duration: 3.2 },
  { narration: "Inside, everything was exactly where they left it, untouched by time or thieves.", start: 3.2, duration: 4 },
  { narration: "", start: 7.2, duration: 1 },
];

await ok("subtitle file: SRT/VTT cues timed, ordered, empty shots skipped (manual upload only)", () => {
  const cues = subtitleCues(shots);
  assert.ok(cues.length >= 2);
  assert.equal(cues[0].start, 0);
  for (let i = 1; i < cues.length; i++) assert.ok(cues[i].start >= cues[i - 1].end - 0.001);
  const srt = buildSrt(shots);
  assert.match(srt, /^1\n00:00:00,000 --> 00:00:/);
  assert.match(srt, /sealed for three/);
  assert.ok(buildVtt(shots).startsWith("WEBVTT\n\n00:00:00.000 --> "));
  assert.ok(captionLines("word ".repeat(30)).every((l) => l.length <= 47));
});

await ok("descriptions: Facebook and Instagram captions carry the AI disclosure, warning, hashtags", () => {
  const d = buildDescriptions({ title: "The Lost Legion", caption: "Three legions vanished.", hashtags: ["history", "#history"], niche: "ancient", format: "short" });
  assert.deepEqual(Object.keys(d).sort(), ["facebook", "instagram"]);
  for (const k of ["facebook", "instagram"]) {
    assert.match(d[k], /AI-generated/);
    assert.match(d[k], /cartoon animation/);
    assert.doesNotMatch(d[k], /stick/);
    assert.match(d[k], /Content note: ancient history/);
    assert.equal((d[k].match(/#history/g) || []).length, 1);
    assert.ok(d[k].length <= 2200);
  }
  assert.equal(contentWarning("true-crime"), null); // non-history niches have no warning
  assert.match(contentWarning("ancient"), /archaeology/);
  assert.match(contentWarning("wars"), /war history/);
  // Explicit sensitive-story warning overrides the niche default.
  const custom = buildDescriptions({ title: "T", caption: "C", niche: "wars", contentWarning: "Content note: discusses a massacre." });
  assert.match(custom.facebook, /massacre/);
});

await ok("pinned comment + hook frame text", () => {
  assert.match(pinnedCommentText({ title: "The Dancing Plague", niche: "dark-history" }), /Had you heard/);
  assert.match(pinnedCommentText({ title: "X", niche: "ancient" }), /ancient world/);
  assert.equal(hookFrameText({ thumbnailText: "sealed 3000 years" }), "SEALED 3000 YEARS");
  assert.equal(hookFrameText({ hook: "Nobody expected the door to open that morning at dawn" }).split(" ").length, 6);
  assert.equal(COVER_TIMESTAMP_MS, 500);
});

await ok("duplicate guard: fingerprint matches queue + posted history", () => {
  const idea = { title: "The Fall of Rome!", query: "fall of rome" };
  assert.equal(contentFingerprint(idea), contentFingerprint({ title: "x", query: "Fall  of Rome" }));
  assert.equal(findDuplicate(idea, { items: [{ id: "a", idea: { title: "Other", query: "fall of rome" } }] }).where, "queue");
  assert.equal(findDuplicate(idea, { history: [{ id: "b", title: "The Fall of Rome", query: "fall of rome" }] }).where, "posted-history");
  assert.equal(findDuplicate(idea, { items: [{ id: "c", idea: { title: "Whale", query: "whale rescue" } }] }), null);
  assert.equal(contentFingerprint({}), null);
});

await ok("failure alerts: platform failures, cover/thumbnail, silent shots", () => {
  const alerts = itemAlerts({
    status: "posted",
    platforms: { facebook: { status: "not_configured" }, instagram: { status: "failed" } },
    coverStatus: "failed: refused", silentShots: [2],
  });
  assert.equal(alerts.length, 4);
  assert.match(alerts.join(" "), /Facebook is not configured/);
  assert.match(alerts.join(" "), /Instagram posting failed/);
  assert.match(alerts.join(" "), /Reel cover/);
  assert.deepEqual(itemAlerts({ status: "ready", platforms: {} }), []);
});

await ok("dashes: em/en dashes and spaced hyphens become commas in captions, specs and stored descriptions", () => {
  assert.equal(noDashes("The legion \u2014 all 5,000 men \u2013 vanished - or did they?"), "The legion, all 5,000 men, vanished, or did they?");
  assert.equal(noDashes("well-known word"), "well-known word"); // plain hyphens in words stay
  const d = buildDescriptions({ title: "T", caption: "It fell \u2014 overnight.", hashtags: ["history"], niche: "ancient" });
  assert.ok(!/[\u2014\u2013]/.test(d.facebook + d.instagram));
  assert.equal(cleanDescriptions({ facebook: "a \u2014 b" }).facebook, "a, b");
  const spec = stripSpecDashes({ title: "A \u2014 B", shots: [{ narration: "He ran \u2014 fast." }] });
  assert.equal(spec.title, "A, B"); assert.equal(spec.shots[0].narration, "He ran, fast.");
});

await ok("auto retry: only transient render failures, backed off, one at a time, never while rendering", () => {
  const now = Date.now(), H = 36e5;
  const f = { status: "failed", error: "Gemini (429): quota exceeded", failedAt: new Date(now - 4 * H), publishAt: new Date(now) };
  assert.ok(pickAutoRetry([f], now));
  assert.equal(pickAutoRetry([{ ...f, autoRetries: 1 }], now), null); // 6h backoff on the 2nd try
  assert.equal(pickAutoRetry([f, { status: "rendering" }], now), null);
  assert.equal(pickAutoRetry([{ ...f, error: "36 shots; a long needs 48-64 shots" }], now), null);
  assert.equal(pickAutoRetry([{ ...f, cloudinary: { url: "x" } }], now), null); // posting failures use their own Retry buttons
  assert.equal(retryPatch(f, now).autoRetries, 1);
});

console.log(`\nproduction-test: ${passed} passed`);
