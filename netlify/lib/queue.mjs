import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";
import { xfetch } from "./llm.mjs";
import { runAutoDelete } from "./autodelete.mjs";

export { shouldDelete, evaluateAutoDelete, autoDeleteEnabled, autoDeleteThumbnailEnabled, autoDeleteQueueItemEnabled, postedHistoryEntry } from "./autodelete.mjs";

// Strong consistency: patchItem is read-modify-write, so a stale read would undo newer changes.
const store = () => getStore({ name: "history-queue", consistency: "strong" });
export const getItem = (id) => store().get("item-" + id, { type: "json" });
export async function patchItem(id, patch) {
  const cur = await getItem(id);
  if (!cur) return null; // removed meanwhile: never recreate it as a half-empty card
  const next = { ...cur, ...patch, updatedAt: new Date().toISOString() };
  await store().setJSON("item-" + id, next);
  return next;
}
export const putItem = (item) => store().setJSON("item-" + item.id, item);
export const removeItem = (id) => store().delete("item-" + id);
// Read in small batches, retrying a failed read once, so one bad blob can't take down the whole list.
async function readAll(s, prefix) {
  const { blobs } = await s.list({ prefix }), out = [];
  let lastError = null;
  const read = (key) => s.get(key, { type: "json" }).catch(() => s.get(key, { type: "json" }))
    .catch((e) => { lastError = e; console.warn(`Could not read ${key}: ${e.message}`); return null; });
  for (let k = 0; k < blobs.length; k += 20) out.push(...(await Promise.all(blobs.slice(k, k + 20).map((b) => read(b.key)))));
  const found = out.filter(Boolean);
  if (!found.length && lastError) throw lastError;
  return found;
}
// Cards without an idea are leftovers of the old patchItem behaviour; ignore them.
export const listItems = async () => (await readAll(store(), "item-")).filter((i) => i.idea);

// Slim posted-history log: written before a queue card is auto-removed
// (every selected platform confirmed + Cloudinary file gone), kept in the
// same store under history-<id> so listItems (item- prefix) never sees it.
// Idempotent per id: a retried removal rewrites the same entry.
export const appendPostedHistory = (entry) => store().setJSON("history-" + entry.id, entry);
export async function listPostedHistory(limit = 100) {
  const all = await readAll(store(), "history-");
  return all.sort((a, b) => new Date(b.queueDeletedAt || b.deletedAt || 0) - new Date(a.queueDeletedAt || a.deletedAt || 0)).slice(0, limit);
}

// Saved production data (script, voiceover) lives in its own store so the queue list stays small.
const prodStore = () => getStore({ name: "history-production", consistency: "strong" });
// Raw voice recordings and generated images are only needed to render; drop them once the video exists.
export async function deleteVoice(id) { const s = prodStore(); for (const p of ["seg", "img"]) { const { blobs } = await s.list({ prefix: `${p}-${id}-` }); await Promise.all(blobs.map((b) => s.delete(b.key))); } }
export async function deleteProduction(id) { await deleteVoice(id); await prodStore().delete("prod-" + id); }

const sha1 = (s) => createHash("sha1").update(s).digest("hex");

// Delete the rendered video from Cloudinary once it has been posted.
export async function destroyAsset(publicId) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) throw new Error("Cloudinary env vars are not set in Netlify.");
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sha1(`invalidate=true&public_id=${publicId}&timestamp=${timestamp}${secret}`);
  const r = await xfetch(`https://api.cloudinary.com/v1_1/${cloud}/video/destroy`, {
    method: "POST",
    body: new URLSearchParams({ public_id: publicId, timestamp, api_key: key, signature, invalidate: "true" }),
  }, { timeout: 30000, label: "Cloudinary delete" });
  const j = await r.json().catch(() => ({}));
  if (!["ok", "not found"].includes(j.result)) throw new Error("Cloudinary delete failed: " + (j.error?.message || JSON.stringify(j).slice(0, 150)));
  return j.result; // "ok", or "not found" when a previous attempt already removed it (idempotent retry)
}

// Delete a thumbnail image from Cloudinary. Only called by attemptAutoDelete
// when AUTO_DELETE_THUMBNAIL is on (default: keep the thumbnail asset).
export async function destroyImageAsset(publicId) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) throw new Error("Cloudinary env vars are not set in Netlify.");
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sha1(`invalidate=true&public_id=${publicId}&timestamp=${timestamp}${secret}`);
  const r = await xfetch(`https://api.cloudinary.com/v1_1/${cloud}/image/destroy`, {
    method: "POST",
    body: new URLSearchParams({ public_id: publicId, timestamp, api_key: key, signature, invalidate: "true" }),
  }, { timeout: 30000, label: "Cloudinary thumbnail delete" });
  const j = await r.json().catch(() => ({}));
  if (!["ok", "not found"].includes(j.result)) throw new Error("Cloudinary thumbnail delete failed: " + (j.error?.message || JSON.stringify(j).slice(0, 150)));
  return j.result;
}

// Auto-delete evaluation + execution for one queue item (state machine in
// lib/autodelete.mjs): deletes the Cloudinary video only when every selected
// platform confirmed posted with a platform id, persists the autoDelete
// status/report/journal either way, and never posts anything. Safe after
// each platform result and from the post-due retry sweep. Destroy failures
// are recorded (attempts/lastError/cleanupError), not thrown; only a persist
// failure throws, and the next sweep re-destroys idempotently ("not found").
export async function attemptAutoDelete(item, opts = {}) {
  return runAutoDelete(item, {
    destroyVideo: destroyAsset,
    destroyThumbnail: destroyImageAsset,
    persist: (patch) => patchItem(item.id, patch),
    // Queue-card removal (AUTO_DELETE_QUEUE_ITEM, default on): history
    // entry first, then the card; production data goes with the card.
    appendHistory: appendPostedHistory,
    removeQueueItem: async (id) => { await deleteProduction(id).catch(() => {}); await removeItem(id); },
    ...opts,
  });
}
