// realtime-test.mjs — realtime history trends (global stories, US trend signals).
// Run: node worker/tools/realtime-test.mjs
// Parsers with fixtures, dedupe/rank, country filter, rejects, stale fallback,
// and collectRealtime with a mocked fetch (no network, no keys).
import assert from "node:assert/strict";
import {
  parseRss, parseReddit, parseSuggest, classifyNiche, rejectReason,
  dedupeCandidates, rankBalanced, filterByCountry, staleFallback,
  collectRealtime, normalizeCountry, FEEDS, buildFeeds, parseOnThisDay,
} from "../../netlify/lib/realtime.mjs";

let passed = 0;
const check = (name, fn) => { const r = fn(); if (r?.then) return r.then(() => { passed++; console.log("ok -", name); }); passed++; console.log("ok -", name); };

const TRENDS_XML = `<?xml version="1.0"?><rss xmlns:ht="https://trends.google.com/trending/rss"><channel>
<item><title>viking ship</title><ht:approx_traffic>200+</ht:approx_traffic><pubDate>Wed, 16 Dec 2026 08:00:00 GMT</pubDate>
<ht:news_item><ht:news_item_title>Viking ship discovered by archaeologists after 1000 years</ht:news_item_title></ht:news_item></item>
<item><title>pyramids &amp; tombs</title><ht:approx_traffic>50,000+</ht:approx_traffic></item>
</channel></rss>`;
const NEWS_XML = `<rss><channel>
<item><title><![CDATA[Archaeologists unearth a lost Roman city - History Today]]></title><link>https://example.com/case</link><pubDate>Wed, 16 Dec 2026 09:00:00 GMT</pubDate><description>A &quot;remarkable&quot; find</description></item>
</channel></rss>`;

await check("parseRss: Google Trends traffic + news context + entities", () => {
  const items = parseRss(TRENDS_XML, { id: "gtrends-us" });
  assert.equal(items.length, 2);
  assert.equal(items[0].traffic, "200+");
  assert.equal(items[0].trafficNum, 200);
  assert.match(items[0].context, /Viking ship discovered/);
  assert.equal(items[1].title, "pyramids & tombs");
  assert.equal(items[1].trafficNum, 50000);
});
await check("parseRss: Google News publisher suffix + CDATA", () => {
  const [i] = parseRss(NEWS_XML, { id: "gnews-us" });
  assert.equal(i.title, "Archaeologists unearth a lost Roman city");
  assert.equal(i.publisher, "History Today");
  assert.equal(i.link, "https://example.com/case");
  assert.match(i.description, /"remarkable"/);
});
await check("parseReddit + parseSuggest", () => {
  const items = parseReddit({ data: { children: [
    { data: { title: "TIL that Vikings reached North America 500 years before Columbus", permalink: "/r/history/x", subreddit: "history", score: 5000, created_utc: 1797400000 } },
    { data: { title: "stickied", stickied: true } },
  ] } });
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Vikings reached North America 500 years before Columbus");
  assert.deepEqual(parseSuggest(["q", ["a", "b"]]), ["a", "b"]);
  assert.deepEqual(parseSuggest(null), []);
});
await check("classifyNiche: four history niches only, word boundaries", () => {
  assert.equal(classifyNiche("Award ceremony honours forward thinking"), null);
  assert.equal(classifyNiche("Ancient tomb discovered by archaeologists"), "ancient");
  assert.equal(classifyNiche("Whale rescued by wildlife team"), null);
  assert.equal(classifyNiche("Suspect arrested after cold case murder investigation"), null); // crime is no longer a niche
  assert.equal(classifyNiche("Vikings raided a monastery in 793"), "medieval");
  assert.equal(classifyNiche("The Battle of Waterloo ended Napoleon's rule"), "wars");
  assert.equal(classifyNiche("The dancing plague of 1518 puzzled historians"), "dark-history");
  assert.equal(classifyNiche("Wartime rationing explained"), null); // "war" only matches as a whole word
});
await check("rejectReason drops gossip/politics/churn, keeps stories", () => {
  assert.ok(rejectReason("Celebrity divorce: reality star dating again"));
  assert.ok(rejectReason("Opinion: prime minister says party leader should resign"));
  assert.ok(rejectReason("India vs Sri Lanka scorecard and match preview"));
  assert.equal(rejectReason("Ukraine war ceasefire talks resume"), "current conflict");
  assert.equal(rejectReason("Ancient aliens built the pyramids, claim says"), "pseudo-history");
  assert.equal(rejectReason("The siege of Constantinople in 1453"), null);
});
await check("dedupe merges cross-source duplicates, unions sources", () => {
  const base = { niche: "ancient", score: 50, kind: "news", weight: 20, publishedAt: null };
  const out = dedupeCandidates([
    { ...base, query: "Archaeologists unearth lost Roman city under a farm field", country: "US", countries: ["US"], source: "Google News US History", sources: ["Google News US History"] },
    { ...base, query: "Archaeologists unearth lost Roman city under a farm field today", country: "ALL", countries: ["ALL"], source: "Reddit r/history", sources: ["Reddit r/history"], score: 40 },
    { ...base, query: "Viking longship found buried beside Norwegian fjord", country: "US", countries: ["US"], source: "Google Trends US", sources: ["Google Trends US"] },
  ]);
  assert.equal(out.length, 2);
  const merged = out.find((c) => c.query.includes("Roman"));
  assert.deepEqual([...merged.countries].sort(), ["ALL", "US"]);
  assert.equal(merged.sources.length, 2);
});
await check("rankBalanced US-first; filterByCountry; US-only normalizeCountry", () => {
  const mk = (country, score, n) => ({ query: `${country} case ${n}`, country, countries: [country], score, niche: "ancient", sources: ["x"] });
  const list = [...Array(20)].map((_, i) => mk("US", 100 - i, i))
    .concat([...Array(5)].map((_, i) => mk("ALL", 60 - i, i)));
  const ranked = rankBalanced(list, { limit: 15, perCountry: 5 });
  assert.ok(ranked.filter((x) => x.country === "US").length >= 5);
  assert.ok(ranked.filter((x) => x.country === "ALL").length >= 5);
  assert.equal(filterByCountry(list, "US").every((x) => x.country === "US"), true);
  assert.equal(normalizeCountry("United States"), "US");
  assert.equal(normalizeCountry("Canada"), null); // US-only: explicitly no UK/Canada
  assert.equal(normalizeCountry("UK"), null);
  assert.equal(normalizeCountry("GB"), null);
});
await check("staleFallback serves last good refresh, labelled", () => {
  const prev = { updatedAt: "2026-12-16T00:00:00Z", ideas: [{ title: "x" }] };
  const stale = staleFallback(prev, null);
  assert.equal(stale.stale, true);
  assert.equal(stale.ideas.length, 1);
  assert.equal(staleFallback(prev, { ideas: [{ title: "y" }] }).stale, false);
  assert.deepEqual(staleFallback(null, null).ideas, []);
});
await check("collectRealtime with mocked fetch: failures tolerated, balanced", async () => {
  const fetchImpl = async (url) => {
    if (url.includes("reddit")) return { ok: false, status: 403, text: async () => "", json: async () => ({}) };
    if (url.includes("abcnews")) throw new Error("fetch failed");
    const tag = url.replace(/[^a-z]/gi, "").slice(-8);
    const xml = `<rss><channel>${[1, 2, 3].map((n) =>
      `<item><title>Archaeologists unearthed ancient Roman ruins ${tag} episode ${n} after excavation ${tag}${n}</title><pubDate>${new Date().toUTCString()}</pubDate></item>`).join("")}</channel></rss>`;
    return { ok: true, status: 200, text: async () => xml, json: async () => ({}) };
  };
  const out = await collectRealtime({ fetchImpl, timeoutMs: 1000 });
  assert.ok(out.okSources >= 5, `okSources=${out.okSources}`);
  assert.ok(out.sources.some((s) => !s.ok && /403|fetch failed/.test(s.error)));
  assert.ok(out.candidates.some((x) => x.country === "US"));
  assert.ok(out.candidates.every((x) => ["US", "ALL"].includes(x.country)), "US/ALL only, no UK/Canada");
  assert.ok(out.candidates.every((x) => ["ancient", "medieval", "wars", "dark-history", null].includes(x.niche)));
  assert.ok(out.candidates.every((x) => x.whyNow && x.source && x.trendSignal));
});
await check("feeds: US trend signals + global history sources, no-key URLs", () => {
  assert.ok(FEEDS.filter((f) => f.country === "US").length >= 2);
  assert.ok(FEEDS.filter((f) => f.country === "ALL").length >= 3);
  assert.ok(FEEDS.every((f) => ["US", "ALL"].includes(f.country)), "no UK/Canada feeds");
  assert.ok(!FEEDS.some((f) => /geo=GB|geo=CA|gl=GB|gl=CA|bbc|cbc|globalnews/i.test(f.url)), "no GB/CA source URLs");
  assert.ok(FEEDS.some((f) => f.url.includes("geo=US")));
  assert.ok(FEEDS.every((f) => f.url.startsWith("https://") && !/api_key|token=/.test(f.url)));
});
await check("parseOnThisDay + buildFeeds: anniversaries become history candidates", () => {
  const items = parseOnThisDay({ selected: [
    { text: "Battle of Hastings begins", year: 1066, pages: [{ extract: "Norman conquest", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Battle_of_Hastings" } } }] },
    { text: "", year: 1 },
  ] });
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Battle of Hastings begins");
  assert.equal(items[0].context, "On this day in 1066");
  assert.equal(items[0].year, 1066);
  assert.deepEqual(parseOnThisDay(null), []);
  const feeds = buildFeeds(Date.UTC(2026, 11, 21));
  const otd = feeds.find((f) => f.kind === "onthisday");
  assert.ok(otd && otd.url.endsWith("/onthisday/selected/12/21"), otd?.url);
  assert.equal(feeds.length, FEEDS.length + 1);
});
console.log(`\nrealtime-test: ${passed} passed`);
