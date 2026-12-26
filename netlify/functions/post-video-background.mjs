import { getItem, patchItem, attemptAutoDelete, deleteProduction } from "../lib/queue.mjs";
import { xfetch } from "../lib/llm.mjs";
import { postToFacebook, facebookConfigured, FB_NOT_CONFIGURED } from "../lib/facebook.mjs";
import { postToInstagram, instagramConfigured, IG_NOT_CONFIGURED } from "../lib/instagram.mjs";
import { pickPlatforms } from "../lib/config.mjs";
import { buildDescriptions, cleanDescriptions, itemAlerts } from "../lib/production.mjs";

// Background function (up to 15 min): download from Cloudinary, post a Facebook
// Page Reel and an Instagram Reel, record a per-platform status, then
// auto-delete the Cloudinary copy ONLY when every selected platform confirmed
// posted with a platform id (state machine: lib/autodelete.mjs; toggle
// AUTO_DELETE_AFTER_POST, default on).
// A failure on one platform never breaks the other: it is recorded under
// platforms.<name> and the MP4+caption stay on Cloudinary for manual upload or
// the Queue's "Retry Facebook" / "Retry Instagram" buttons.
// { facebookOnly: true } / { instagramOnly: true } retry that platform alone.
export default async (req) => {
  if (!process.env.WORKER_SECRET || req.headers.get("x-worker-secret") !== process.env.WORKER_SECRET) return;
  const { id, facebookOnly, instagramOnly } = await req.json().catch(() => ({}));
  const singleRetry = facebookOnly || instagramOnly;
  const it = id && (await getItem(id));
  if (!it || !it.cloudinary) return;
  if (singleRetry ? !["posted", "ready", "failed"].includes(it.status) : it.status !== "ready") return;

  const selected = pickPlatforms(it.idea || {});
  // Items queued before YouTube/TikTok were removed may still list them: keep
  // only Facebook/Instagram so auto-delete never waits for a platform that no
  // longer exists.
  it.idea = { ...(it.idea || {}), platforms: selected };
  const platforms = {
    facebook: { status: selected.includes("facebook") ? "pending" : "skipped", ...(it.platforms?.facebook || {}) },
    instagram: { status: selected.includes("instagram") ? "pending" : "skipped", ...(it.platforms?.instagram || {}) },
  };
  if (!selected.includes("facebook")) platforms.facebook = { status: "skipped" };
  if (!selected.includes("instagram")) platforms.instagram = { status: "skipped" };
  const long = it.lengthMode === "long" || it.idea?.length === "long";
  const title = it.videoTitle || it.idea?.title || "History story";
  const hashtags = it.hashtags || [];
  // Platform descriptions (worker-built; rebuilt here for older items).
  const descriptions = cleanDescriptions(it.descriptions) || buildDescriptions({ title, caption: it.caption || "", hashtags, niche: it.niche || it.idea?.niche, format: long ? "long" : "short", hook: it.idea?.hook });
  let coverBuf = null;
  const downloadCover = async () => {
    if (coverBuf || !it.cover?.url) return coverBuf;
    try {
      const r = await xfetch(it.cover.url, {}, { timeout: 60000, label: "Downloading the Reel cover" });
      if (r.ok) coverBuf = Buffer.from(await r.arrayBuffer());
    } catch { /* cover is best effort everywhere */ }
    return coverBuf;
  };

  if (!singleRetry) await patchItem(id, { status: "posting", postingAt: new Date().toISOString(), platforms, idea: it.idea });

  // Mutable snapshot the auto-delete machine judges; attemptAutoDelete
  // persists autoDelete status/report/journal and, when eligible, destroys
  // the Cloudinary asset. It must never break posting, so failures to even
  // record the decision are logged and posting continues (post-due retries
  // the delete later; the asset is still there).
  let snapshot = { ...it, platforms };
  let queueCardRemoved = false;
  const evaluateAutoDelete = async () => {
    try {
      const r = await attemptAutoDelete(snapshot);
      if (r.queueRemoved) queueCardRemoved = true;
      snapshot = { ...snapshot, ...r.item, platforms: snapshot.platforms };
      console.log(`[${id}] ${r.report}`);
      return r;
    } catch (e) {
      console.warn(`[${id}] Auto-delete evaluation failed (asset kept, post-due will retry): ${String(e.message).slice(0, 200)}`);
      return null;
    }
  };

  let buf = null;
  const download = async () => {
    if (buf) return buf;
    const v = await xfetch(it.cloudinary.url, {}, { timeout: 180000, label: "Downloading the video from Cloudinary" });
    if (!v.ok) throw new Error("Couldn't download the video from Cloudinary (" + v.status + ").");
    buf = Buffer.from(await v.arrayBuffer());
    return buf;
  };

  // ---- Facebook Page Reel (Shorts only; never breaks other platforms) ----
  if (!instagramOnly && selected.includes("facebook") && platforms.facebook.status !== "posted") {
    if (!facebookConfigured()) {
      platforms.facebook = { status: "not_configured", note: FB_NOT_CONFIGURED, checkedAt: new Date().toISOString() };
    } else {
      try {
        const r = await postToFacebook({ title, caption: descriptions.facebook, hashtags: [], videoUrl: it.cloudinary.url, buffer: await download(), durationSec: it.durationSec || null, coverBuffer: await downloadCover() });
        platforms.facebook = {
          status: r.status, id: r.id || r.videoId || null, videoId: r.videoId || null, postId: r.postId || null,
          url: r.url || null, source: r.source || null, coverStatus: r.coverStatus || null,
          note: r.note || null, postedAt: r.status === "posted" ? new Date().toISOString() : null,
        };
      } catch (e) {
        platforms.facebook = { status: "failed", error: String(e.message).slice(0, 300), note: "MP4+caption saved for manual upload", failedAt: new Date().toISOString() };
      }
    }
  }

  // ---- Instagram Reel (Shorts only, opt-in; Meta fetches the public Cloudinary URL) ----
  if (!facebookOnly && selected.includes("instagram") && platforms.instagram.status !== "posted") {
    if (!instagramConfigured()) {
      platforms.instagram = { status: "not_configured", note: IG_NOT_CONFIGURED, checkedAt: new Date().toISOString() };
    } else {
      try {
        const r = await postToInstagram({ title, caption: descriptions.instagram || descriptions.facebook, hashtags: [], videoUrl: it.cloudinary.url, coverUrl: it.cover?.url || null, durationSec: it.durationSec || null, containerId: platforms.instagram.containerId || null });
        platforms.instagram = {
          status: r.status, id: r.id || r.mediaId || null, mediaId: r.mediaId || null, containerId: r.containerId || null,
          url: r.url || null, note: r.note || null, postedAt: r.status === "posted" ? new Date().toISOString() : null,
        };
      } catch (e) {
        platforms.instagram = { status: "failed", error: String(e.message).slice(0, 300), note: "MP4+caption saved for manual upload", failedAt: new Date().toISOString() };
      }
    }
  }

  const anyPosted = platforms.facebook.status === "posted" || platforms.instagram.status === "posted";
  const status = anyPosted ? "posted" : "failed";
  const coverStatus = platforms.facebook.coverStatus || it.coverStatus || null;
  await patchItem(id, {
    status, platforms, idea: it.idea, coverStatus,
    alerts: itemAlerts({ ...it, status, platforms, coverStatus }),
    postedAt: anyPosted ? (it.postedAt || new Date().toISOString()) : it.postedAt || null,
    failedAt: anyPosted ? null : new Date().toISOString(),
    error: anyPosted ? null : (platforms.facebook.error || platforms.instagram.error || platforms.facebook.note || platforms.instagram.note || "Posting failed"),
  });
  if (anyPosted) await deleteProduction(id).catch(() => {});

  // Final auto-delete evaluation with both platform results in. Deletes the
  // Cloudinary MP4 only when every selected platform confirmed with an id;
  // manual fallbacks / failures / pending keep it for manual upload or a
  // TikTok retry, and a failed destroy is retried by post-due (no re-post).
  snapshot = { ...snapshot, status, platforms };
  const result = await evaluateAutoDelete();
  const decision = result?.decision;
  if (snapshot.cloudinary && decision?.blocking?.length) {
    await patchItem(id, { cloudinaryDeleted: false, manualUpload: { url: it.cloudinary.url, caption: it.caption || "", hashtags, reason: platforms.facebook.note || platforms.facebook.error || platforms.instagram.note || platforms.instagram.error || decision.report } });
  } else if (snapshot.cloudinary && it.manualUpload) {
    // Both confirmed (or auto-delete off / delete retry pending): a stale
    // manual-upload pointer from an earlier attempt no longer applies.
    await patchItem(id, { cloudinaryDeleted: false, manualUpload: null });
  }
};
