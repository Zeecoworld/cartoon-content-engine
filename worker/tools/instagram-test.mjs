// Instagram Reels publishing tests (no network, no keys). Mocked Graph API.
// Run: node worker/tools/instagram-test.mjs
import assert from "node:assert/strict";
import {
  instagramConfigured, instagramToken, instagramStatus, graphVersion, buildInstagramCaption,
  buildContainerPayload, interpretContainerStatus, postToInstagram, IG_NOT_CONFIGURED, IG_REEL_MAX_SEC,
} from "../../netlify/lib/instagram.mjs";

let passed = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { passed++; console.log("ok -", name); });
const ENV = { IG_USER_ID: "17841400000000000", IG_ACCESS_TOKEN: "tok_ig" };
const res = (status, body) => ({ ok: status < 300, status, json: async () => body });
const VIDEO = "https://res.cloudinary.com/demo/video/upload/history.mp4";

// Mock Graph API; `script.statuses` is the sequence of status_code values the container reports.
const mockGraph = (log, { statuses = ["FINISHED"], containerErr = null, publishErr = null, permalink = "https://www.instagram.com/reel/ABC123/" } = {}) => {
  let polls = 0;
  return async (url, init = {}) => {
    const method = init.method || "GET";
    const body = init.body ? Object.fromEntries(init.body) : {};
    log.push({ url, method, body, auth: init.headers?.Authorization });
    if (url.includes("/media_publish")) return publishErr ? res(publishErr.status, { error: publishErr.error }) : res(200, { id: "1790000000001" });
    if (url.includes("/media?") === false && /\/media$/.test(url.split("?")[0])) return containerErr ? res(containerErr.status, { error: containerErr.error }) : res(200, { id: "container_1" });
    if (url.includes("/container_1")) { const code = statuses[Math.min(polls++, statuses.length - 1)]; return res(200, { status_code: code, status: code === "ERROR" ? "2207026: video format unsupported" : code }); }
    if (url.includes("/1790000000001")) return res(200, { permalink });
    return res(404, { error: { message: "unexpected " + url } });
  };
};
const fast = { pollMs: 1, maxPolls: 6 };

await ok("configured only with IG_USER_ID + a token; FB token is the fallback", () => {
  assert.equal(instagramConfigured({}), false);
  assert.equal(instagramConfigured({ IG_USER_ID: "1" }), false);
  assert.equal(instagramConfigured({ IG_ACCESS_TOKEN: "t" }), false);
  assert.equal(instagramConfigured(ENV), true);
  assert.equal(instagramConfigured({ IG_USER_ID: "1", FB_PAGE_ACCESS_TOKEN: "fbtok" }), true);
  assert.equal(instagramToken({ IG_ACCESS_TOKEN: "a", FB_PAGE_ACCESS_TOKEN: "b" }), "a");
  assert.equal(instagramToken({ FB_PAGE_ACCESS_TOKEN: "b" }), "b");
  const st = instagramStatus({ IG_USER_ID: "42", FB_PAGE_ACCESS_TOKEN: "secret" });
  assert.equal(st.configured, true); assert.equal(st.tokenFrom, "FB_PAGE_ACCESS_TOKEN");
  assert.ok(!JSON.stringify(st).includes("secret"), "status never leaks the token");
  assert.equal(graphVersion({}), "v27.0"); assert.equal(graphVersion({ IG_GRAPH_VERSION: "v30.1" }), "v30.1"); assert.equal(graphVersion({ IG_GRAPH_VERSION: "evil/../" }), "v27.0");
});

await ok("caption: hashtags normalised, de-duplicated, capped at 30 and 2200 chars", () => {
  assert.equal(buildInstagramCaption({ caption: "Vikings reached America", hashtags: ["history", "#history", "norse saga"] }), "Vikings reached America\n#history #norsesaga");
  assert.equal(buildInstagramCaption({ title: "Title only" }), "Title only");
  const many = buildInstagramCaption({ caption: "x", hashtags: Array.from({ length: 50 }, (_, i) => `tag${i}`) });
  assert.equal(many.split("\n")[1].split(" ").length, 30);
  assert.ok(buildInstagramCaption({ caption: "y".repeat(5000) }).length <= 2200);
});

await ok("container payload: REELS, https-only video, optional cover, share_to_feed", () => {
  const p = buildContainerPayload({ videoUrl: VIDEO, caption: "hi", coverUrl: "https://x.test/c.jpg" });
  assert.deepEqual(p, { media_type: "REELS", video_url: VIDEO, caption: "hi", share_to_feed: "true", cover_url: "https://x.test/c.jpg" });
  assert.equal(buildContainerPayload({ videoUrl: VIDEO, shareToFeed: false }).share_to_feed, "false");
  assert.ok(!("cover_url" in buildContainerPayload({ videoUrl: VIDEO, coverUrl: "http://insecure/c.jpg" })));
  assert.throws(() => buildContainerPayload({ videoUrl: "http://insecure/v.mp4" }), /public HTTPS/);
  assert.throws(() => buildContainerPayload({}), /public HTTPS/);
});

await ok("container status: FINISHED publishes, ERROR/EXPIRED fail, anything else keeps waiting", () => {
  assert.equal(interpretContainerStatus({ status_code: "FINISHED" }).state, "finished");
  assert.equal(interpretContainerStatus({ status_code: "IN_PROGRESS" }).state, "processing");
  assert.equal(interpretContainerStatus({ status_code: "ERROR", status: "bad" }).state, "failed");
  assert.equal(interpretContainerStatus({ status_code: "EXPIRED" }).state, "failed");
  assert.equal(interpretContainerStatus({}).state, "processing");
});

await ok("not configured: labelled, nothing is called", async () => {
  const log = [];
  const r = await postToInstagram({ caption: "x", videoUrl: VIDEO, env: {}, fetchImpl: mockGraph(log) });
  assert.equal(r.status, "not_configured"); assert.equal(r.note, IG_NOT_CONFIGURED); assert.equal(log.length, 0);
});

await ok("happy path: container -> wait for FINISHED -> publish -> permalink", async () => {
  const log = [];
  const r = await postToInstagram({ title: "T", caption: "Hello", hashtags: ["history"], videoUrl: VIDEO, coverUrl: "https://x.test/c.jpg", env: ENV, ...fast, fetchImpl: mockGraph(log, { statuses: ["IN_PROGRESS", "IN_PROGRESS", "FINISHED"] }) });
  assert.equal(r.status, "posted"); assert.equal(r.mediaId, "1790000000001"); assert.equal(r.containerId, "container_1");
  assert.equal(r.url, "https://www.instagram.com/reel/ABC123/");
  const create = log[0];
  assert.match(create.url, /graph\.facebook\.com\/v27\.0\/17841400000000000\/media$/);
  assert.equal(create.method, "POST"); assert.equal(create.auth, "Bearer tok_ig");
  assert.equal(create.body.media_type, "REELS"); assert.equal(create.body.video_url, VIDEO);
  assert.equal(create.body.caption, "Hello\n#history"); assert.equal(create.body.cover_url, "https://x.test/c.jpg");
  const pub = log.find((l) => l.url.includes("/media_publish"));
  assert.equal(pub.body.creation_id, "container_1");
  assert.equal(log.filter((l) => l.url.includes("/container_1")).length, 3, "polled until FINISHED");
  assert.ok(log.indexOf(pub) > log.findLastIndex((l) => l.url.includes("/container_1")), "publish only after FINISHED");
});

await ok("a missing permalink never fails a live post", async () => {
  const log = []; const base = mockGraph(log);
  const f = async (url, init) => url.includes("/1790000000001") ? res(500, { error: { message: "boom" } }) : base(url, init);
  const r = await postToInstagram({ caption: "x", videoUrl: VIDEO, env: ENV, ...fast, fetchImpl: f });
  assert.equal(r.status, "posted"); assert.equal(r.url, null);
});

await ok("processing error stops before publishing; still-processing returns a retryable status", async () => {
  const log = [];
  await assert.rejects(postToInstagram({ caption: "x", videoUrl: VIDEO, env: ENV, ...fast, fetchImpl: mockGraph(log, { statuses: ["IN_PROGRESS", "ERROR"] }) }), /processing failed.*unsupported/);
  assert.ok(!log.some((l) => l.url.includes("/media_publish")), "never publishes a failed container");
  const slow = await postToInstagram({ caption: "x", videoUrl: VIDEO, env: ENV, pollMs: 1, maxPolls: 3, fetchImpl: mockGraph([], { statuses: ["IN_PROGRESS"] }) });
  assert.equal(slow.status, "processing"); assert.equal(slow.containerId, "container_1"); assert.match(slow.note, /Retry/);
});

await ok("errors: 4xx fails fast with code + message; 5xx is retried; long videos rejected up front", async () => {
  let calls = 0;
  const denied = async () => { calls++; return res(400, { error: { code: 10, message: "permission denied", error_subcode: 2207 } }); };
  await assert.rejects(postToInstagram({ caption: "x", videoUrl: VIDEO, env: ENV, ...fast, fetchImpl: denied }), /400, code 10\/2207.*permission denied/);
  assert.equal(calls, 1, "no retry on 4xx");
  let n = 0; const base = mockGraph([]);
  const flaky = async (url, init) => (url.endsWith("/media") && n++ === 0) ? res(500, { error: { code: 1, message: "transient" } }) : base(url, init);
  const r = await postToInstagram({ caption: "x", videoUrl: VIDEO, env: ENV, ...fast, fetchImpl: flaky });
  assert.equal(r.status, "posted"); assert.equal(n, 2, "container creation retried once");
  await assert.rejects(postToInstagram({ caption: "x", videoUrl: VIDEO, env: ENV, durationSec: IG_REEL_MAX_SEC + 5, fetchImpl: mockGraph([]) }), /at most 900s/);
  await assert.rejects(postToInstagram({ caption: "x", videoUrl: "http://insecure/v.mp4", env: ENV, fetchImpl: mockGraph([]) }), /public HTTPS/);
});

await ok("retry after 'still processing' reuses the container (no second container) and publishes it", async () => {
  const log = [];
  const f = mockGraph(log, { statuses: ["FINISHED"] });
  const r = await postToInstagram({ title: "T", caption: "c", hashtags: [], videoUrl: VIDEO, containerId: "container_1", env: ENV, fetchImpl: f, ...fast });
  assert.equal(r.status, "posted");
  assert.equal(log.filter((c) => /\/media$/.test(c.url.split("?")[0])).length, 0, "no new container was created");
  assert.ok(log.some((c) => c.url.includes("/media_publish") && c.body.creation_id === "container_1"));
});

console.log(`\ninstagram-test: ${passed} passed`);
