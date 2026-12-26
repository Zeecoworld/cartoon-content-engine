// Instagram Reels publishing via the Instagram Graph API (Content
// Publishing). OPT-IN platform: nothing here runs unless "instagram" is a
// selected platform AND IG_USER_ID + a Meta access token are configured.
// Flow (Meta's documented container publishing for Reels):
//   1. POST graph.facebook.com/{version}/{ig-user-id}/media
//      media_type=REELS, video_url=<public HTTPS MP4>, caption,
//      share_to_feed=true, optional cover_url   -> { id: <container-id> }
//   2. Poll GET /{container-id}?fields=status_code,status until
//      status_code === "FINISHED" (IN_PROGRESS keeps polling; ERROR and
//      EXPIRED fail).
//   3. POST /{ig-user-id}/media_publish creation_id=<container-id>
//      -> { id: <media-id> }
//   4. GET /{media-id}?fields=permalink for the public URL.
// Instagram FETCHES the video itself, so video_url must be publicly
// reachable: the Cloudinary URL the worker already uploads works, which is
// why this platform needs no binary upload.
// Rules: an Instagram Business or Creator account linked to a Facebook
// Page; vertical 9:16, H.264 + AAC MP4. Long (16:9) videos never go to
// Instagram: pickPlatforms drops the platform for long items.
//
// Auth is env-based (mirrors Facebook): IG_USER_ID (the Instagram
// professional account id, NOT the username) + IG_ACCESS_TOKEN, or the
// same long-lived Meta token as Facebook (FB_PAGE_ACCESS_TOKEN) when the
// token carries instagram_basic + instagram_content_publish +
// pages_show_list + pages_read_engagement. Steps are in DEPLOY-CHECKLIST.md.
// HONEST CAVEAT: with Standard Access these permissions work for accounts
// whose owner has a role on the Meta app (your own account). Publishing to
// accounts run by anyone else needs Advanced Access (Meta App Review).
// IG_GRAPH_VERSION overrides the API version (default v27.0).
//
// Nothing here throws into the other platforms' paths: callers catch and
// record a per-platform status.
import { xfetch } from "./llm.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const IG_NOT_CONFIGURED = "not configured - MP4+caption saved for manual upload";
export const IG_CAVEAT = "Standard Access publishes to your own Instagram professional account (app role holders). Accounts run by anyone else need Meta App Review (Advanced Access).";
export const IG_REEL_MAX_SEC = 900;

export const instagramToken = (env = process.env) => env.IG_ACCESS_TOKEN || env.FB_PAGE_ACCESS_TOKEN || "";
export function instagramConfigured(env = process.env) {
  return !!(env.IG_USER_ID && instagramToken(env));
}
export const graphVersion = (env = process.env) => {
  const v = String(env.IG_GRAPH_VERSION || env.FB_GRAPH_VERSION || "v27.0").trim().replace(/^\/+|\/+$/g, "");
  return /^v\d+\.\d+$/.test(v) ? v : "v27.0";
};
export const graphBase = (env = process.env) => `https://graph.facebook.com/${graphVersion(env)}`;
const boolEnv = (env, name, dflt = false) => (env[name] === undefined ? dflt : /^(1|true|yes|on)$/i.test(String(env[name])));

export function instagramStatus(env = process.env) {
  return {
    configured: instagramConfigured(env),
    userId: env.IG_USER_ID || null, // account ids are public identifiers, not secrets
    graphVersion: graphVersion(env),
    tokenFrom: env.IG_ACCESS_TOKEN ? "IG_ACCESS_TOKEN" : env.FB_PAGE_ACCESS_TOKEN ? "FB_PAGE_ACCESS_TOKEN" : null,
    caveat: IG_CAVEAT,
  };
}

// Caption = caption (or title) + hashtags, de-duplicated. Instagram allows
// 2200 characters and at most 30 hashtags.
export function buildInstagramCaption({ title = "", caption = "", hashtags = [] } = {}) {
  const tags = [...new Set((hashtags || []).map((h) => "#" + String(h).trim().replace(/^#+/, "").replace(/\s+/g, "")).filter((h) => h.length > 1))].slice(0, 30);
  const head = [caption || title].map((s) => String(s || "").trim()).filter(Boolean).join(" ");
  return [head, tags.join(" ")].filter(Boolean).join("\n").slice(0, 2200);
}

// Pure payload builder (unit-tested in worker/tools/instagram-test.mjs).
export function buildContainerPayload({ videoUrl, caption = "", coverUrl = null, shareToFeed = true } = {}) {
  if (!videoUrl || !/^https:\/\//i.test(videoUrl)) throw new Error("Instagram needs a public HTTPS video URL (the Cloudinary MP4) for Meta to fetch.");
  return {
    media_type: "REELS",
    video_url: videoUrl,
    caption: String(caption || "").slice(0, 2200),
    share_to_feed: shareToFeed ? "true" : "false",
    ...(coverUrl && /^https:\/\//i.test(coverUrl) ? { cover_url: coverUrl } : {}),
  };
}

// Interpret GET /{container-id}?fields=status_code,status.
// -> { state: "finished"|"processing"|"failed", detail }
export function interpretContainerStatus(json = {}) {
  const code = String(json.status_code || "").toUpperCase();
  if (code === "FINISHED" || code === "PUBLISHED") return { state: "finished", detail: code };
  if (code === "ERROR" || code === "EXPIRED") return { state: "failed", detail: json.status || code };
  return { state: "processing", detail: json.status || code || "processing" };
}

export const instagramUrl = (mediaId, permalink = null) => permalink || null;

// Graph call with bounded retries on transient failures (5xx / rate limit /
// network). 4xx (bad token, missing permission, invalid param) fails fast.
async function graph(path, { env, method = "POST", params = null, timeout = 60000, label, fetchImpl, retries = 2 } = {}) {
  const url = graphBase(env) + path + (method === "GET" && params ? "?" + new URLSearchParams(params) : "");
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const r = await fetchImpl(url, {
        method,
        headers: { Authorization: `Bearer ${instagramToken(env)}`, ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
        body: method === "POST" ? new URLSearchParams(params || {}) : undefined,
      }, { timeout, label: label || `Instagram ${path}` });
      const j = await r.json().catch(() => ({}));
      if (r.ok && !j.error) return j;
      const code = j.error?.code, sub = j.error?.error_subcode;
      const msg = `Instagram ${label || path} failed (${r.status}${code ? `, code ${code}${sub ? "/" + sub : ""}` : ""}): ${j.error?.error_user_msg || j.error?.message || JSON.stringify(j).slice(0, 200)}`;
      const transient = r.status >= 500 || r.status === 429 || [4, 17, 32, 613].includes(code); // Meta throttling codes
      lastErr = new Error(msg);
      if (!transient || attempt === retries) throw lastErr;
    } catch (e) {
      lastErr = e;
      if (attempt === retries || /failed \(4\d\d/.test(e.message)) throw e;
    }
    await sleep(2000 * (attempt + 1));
  }
  throw lastErr;
}

// Post one Reel. Returns { status, id, mediaId, containerId, url, note }.
// Throws on failure; the caller records it as the Instagram platform status
// and keeps the Cloudinary MP4 for manual upload / retry.
// fetchImpl is injectable for tests; production uses xfetch (timed fetch).
export async function postToInstagram({ title, caption, hashtags, videoUrl = null, coverUrl = null, durationSec = null, containerId: existingContainer = null, env = process.env, pollMs = Number(env.IG_POLL_MS || 5000), maxPolls = Number(env.IG_MAX_POLLS || 36), fetchImpl = xfetch } = {}) {
  if (!instagramConfigured(env)) return { status: "not_configured", note: IG_NOT_CONFIGURED };
  if (durationSec && durationSec > IG_REEL_MAX_SEC) {
    throw new Error(`Video is ${Math.round(durationSec)}s; Instagram Reels via the API are at most ${IG_REEL_MAX_SEC}s. Post the Short format to Instagram instead.`);
  }
  const userId = encodeURIComponent(env.IG_USER_ID);
  const fullCaption = buildInstagramCaption({ title, caption, hashtags });

  // 0. A retry after "still processing" reuses that container (no duplicate).
  let reuse = null;
  if (existingContainer) {
    const st = await graph(`/${encodeURIComponent(existingContainer)}`, { env, method: "GET", label: "Reels status", fetchImpl, params: { fields: "status_code,status" } }).catch(() => null);
    const code = String(st?.status_code || "").toUpperCase();
    if (code === "PUBLISHED") return { status: "posted", id: existingContainer, mediaId: existingContainer, containerId: existingContainer, url: null, note: null };
    if (st && code !== "ERROR" && code !== "EXPIRED") reuse = existingContainer;
  }
  // 1. Create the Reels container (Meta fetches the public video URL).
  const container = reuse ? { id: reuse } : await graph(`/${userId}/media`, {
    env, label: "Reels container", fetchImpl,
    params: buildContainerPayload({ videoUrl, caption: fullCaption, coverUrl, shareToFeed: boolEnv(env, "IG_SHARE_TO_FEED", true) }),
  });
  const containerId = container.id;
  if (!containerId) throw new Error("Instagram Reels container returned no id.");

  // 2. Wait for processing. Only FINISHED may be published.
  let last = { state: "processing", detail: "processing" };
  for (let n = 0; n < maxPolls; n++) {
    const j = await graph(`/${encodeURIComponent(containerId)}`, {
      env, method: "GET", label: "Reels status", fetchImpl, params: { fields: "status_code,status" },
    }).catch((e) => ({ _error: e.message }));
    if (!j._error) {
      last = interpretContainerStatus(j);
      if (last.state === "finished") break;
      if (last.state === "failed") throw new Error(`Instagram Reel processing failed: ${last.detail} (container ${containerId})`);
    }
    if (n < maxPolls - 1) await sleep(pollMs);
  }
  if (last.state !== "finished") {
    return { status: "processing", id: null, containerId, url: null, note: `Still processing on Instagram (${last.detail}); container ${containerId}. Retry to publish once it finishes.` };
  }

  // 3. Publish the finished container.
  const published = await graph(`/${userId}/media_publish`, { env, label: "Reels publish", fetchImpl, params: { creation_id: containerId } });
  const mediaId = published.id;
  if (!mediaId) throw new Error("Instagram media_publish returned no media id.");

  // 4. Permalink (best effort: a missing permalink never fails a live post).
  const meta = await graph(`/${encodeURIComponent(mediaId)}`, { env, method: "GET", label: "Reel permalink", fetchImpl, params: { fields: "permalink" } }).catch(() => ({}));
  return { status: "posted", id: mediaId, mediaId, containerId, url: instagramUrl(mediaId, meta.permalink || null), note: null };
}
