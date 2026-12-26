// Offline sample: hand-written history story -> validateSpec -> layoutShots ->
// silent narration WAV + synthesized music -> Remotion render (no Gemini,
// Cloudinary or social keys needed). Useful for previewing look and pacing.
//   node tools/sample-render.mjs                 # build props + render the full MP4
//   node tools/sample-render.mjs --props-only    # only write work/sample/props.json (+ wavs)
//   node tools/sample-render.mjs --frames 0-299  # render a frame range (video only) to chunk-*.mp4
// Set BROWSER_EXECUTABLE to a Chrome/Chromium if Remotion cannot download one.
import fs from "node:fs";
import path from "node:path";
import { validateSpec, withTimings, sceneSeed } from "../engine/spec.mjs";
import { layoutShots } from "../run.mjs";
import { synthMusic, encodeWav } from "../engine/audio.mjs";
import { estimateSpeechSec, silentPcm, assembleWav } from "../engine/tts.mjs";

const dir = path.resolve("work/sample"); fs.mkdirSync(dir, { recursive: true });
const C = (role, emotion, pose, x, flip = false, prop = null) => ({ role, emotion, pose, x, z: 0, scale: 1, flip, prop, skin: "light" });
const S = (narration, environment, timeOfDay, camera, mood, characters) => ({ narration, environment, timeOfDay, camera, mood, characters });
const raw = {
  title: "The Dancing Plague of 1518", niche: "dark-history",
  factCheckNote: "Verify: Strasbourg, July 1518; Frau Troffea; roughly 400 dancers at the peak (estimates vary); doctors blamed hot blood; stage and musicians; shrine of St Vitus; causes still debated (stress, hunger, mass psychogenic illness). Sources: 16th-century city records and modern historians such as John Waller.",
  contentWarning: "Content note: an unexplained historical episode, told without graphic detail.",
  hookText: "400 people could not stop dancing", hookLines: ["400 PEOPLE", "COULD NOT STOP", "DANCING"],
  caption: "In 1518, hundreds of people danced for days in Strasbourg, and historians still debate why.", hashtags: ["history", "darkhistory", "weirdhistory", "1518"],
  thumbnail: { text: "THEY COULD NOT STOP", emotion: "shocked", accent: "orange" },
  shots: [
    S("In July 1518, a woman began to dance in a street, and she could not stop.", "village", "day", "push", "tense", [C("commoner", "scared", "cheer", 0)]),
    S("Within days, dozens more had joined her, dancing for hours without rest.", "market", "day", "pan", "tense", [C("commoner", "worried", "cheer", -1.0), C("peasant", "scared", "wave", 0.1, true), C("merchant", "shocked", "cheer", 1.1)]),
    S("Within a month, around four hundred people were caught up in the dancing.", "village", "sunset", "aerial", "dark", [C("peasant", "scared", "cheer", -1.3), C("commoner", "worried", "wave", -0.3), C("monk", "worried", "look", 0.7, true), C("merchant", "scared", "cheer", 1.4, true)]),
    S("City leaders were alarmed, and they asked their doctors what to do.", "throne-room", "day", "closeup", "tense", [C("noble", "worried", "look", -0.9), C("ruler", "determined", "point", 0.9, true)]),
    S("The doctors blamed hot blood and, strangely, advised even more dancing.", "library", "day", "push", "curious", [C("scholar", "deadpan", "point", -0.7, false, "scroll"), C("noble", "shocked", "recoil", 0.9, true)]),
    S("So the city built a stage and hired musicians to keep everyone moving.", "market", "sunset", "pan", "dark", [C("merchant", "determined", "point", -1.0), C("commoner", "scared", "cheer", 0.2), C("peasant", "worried", "cheer", 1.2, true)]),
    S("That did not help, and the dancers were taken to a shrine to pray.", "village", "day", "static", "calm", [C("monk", "determined", "stand", -0.6, false, "scroll"), C("commoner", "sad", "stand", 0.6, true)]),
    S("Historians still debate the cause: stress, hunger, or something else entirely.", "library", "night", "closeup", "curious", [C("scholar", "suspicious", "search", -0.6, false, "torch"), C("explorer", "suspicious", "look", 0.8, true, "map")]),
    S("By September it faded away, and the mystery has never been fully solved.", "village", "sunset", "push", "hopeful", [C("commoner", "relieved", "wave", -0.5), C("peasant", "relieved", "stand", 0.6, true)]),
  ],
};
const spec = validateSpec(raw, "short");
const durs = spec.shots.map((s) => estimateSpeechSec(s.narration));
const { shots, durationSec } = layoutShots(spec.shots, durs, withTimings);
fs.writeFileSync(path.join(dir, "voice.wav"), assembleWav(shots, shots.map((s) => silentPcm(s.voiceDuration)), durationSec));
const music = synthMusic({ durationSec, mood: "dark", seed: 18 });
fs.writeFileSync(path.join(dir, "music.wav"), encodeWav(music.samples, music.sampleRate));
const props = {
  shots, format: "short", seed: sceneSeed(spec.title, "sample"), durationSec, hasVoice: false, audio: "voice.wav",
  title: spec.title, thumbnail: spec.thumbnail, channel: "Cartoon History", captions: false,
  hookText: spec.hookText, hookLines: spec.hookLines, hookAccent: "#f2762b",
};
fs.writeFileSync(path.join(dir, "props.json"), JSON.stringify(props, null, 1));
console.log(`spec ok: ${shots.length} shots, ${durationSec.toFixed(1)}s, ${Math.ceil(durationSec * 30)} frames`);
if (process.argv.includes("--props-only")) process.exit(0);

const range = (process.argv.find((a) => a.startsWith("--frames=")) || "").slice(9) || (process.argv.includes("--frames") ? process.argv[process.argv.indexOf("--frames") + 1] : "");
const { bundle } = await import("@remotion/bundler");
const { renderMedia, selectComposition } = await import("@remotion/renderer");
const browserExecutable = process.env.BROWSER_EXECUTABLE || undefined, chromiumOptions = { gl: process.env.RENDER_GL || "swangle" };
const bundleDir = path.resolve("work/bundle");
const serveUrl = fs.existsSync(path.join(bundleDir, "index.html")) && range ? bundleDir
  : await bundle({ entryPoint: path.resolve("remotion/index.jsx"), publicDir: dir, outDir: bundleDir });
const composition = await selectComposition({ serveUrl, id: "HistoryStory", inputProps: props, browserExecutable, chromiumOptions });
const [from, to] = range ? range.split("-").map(Number) : [null, null];
const t0 = Date.now();
await renderMedia({
  composition, serveUrl, codec: "h264", crf: 24, inputProps: props, browserExecutable, chromiumOptions, concurrency: 1,
  ...(range ? { muted: true, frameRange: [from, to], outputLocation: path.join(dir, `chunk-${String(from).padStart(5, "0")}.mp4`) }
    : { outputLocation: path.join(dir, "sample-history-story.mp4") }),
});
console.log(`rendered ${range || "all"} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
