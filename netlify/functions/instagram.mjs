import { instagramStatus } from "../lib/instagram.mjs";
import { safe } from "../lib/safe.mjs";
// Read-only Instagram connection status for the Queue page (no secrets exposed).
export default safe(async () => Response.json(instagramStatus(), { headers: { "cache-control": "no-store" } }));
export const config = { path: ["/api/instagram", "/api/instagram/*"] };
