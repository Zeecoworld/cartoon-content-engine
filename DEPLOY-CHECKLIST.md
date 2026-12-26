> **Facebook + Instagram only.** This version posts Reels to a Facebook Page and an Instagram professional
> account. YouTube and TikTok were removed (code, Queue banners, env vars). Any YouTube or TikTok steps further
> down this file are obsolete; ignore them. Videos are always vertical Shorts (no 16:9 Long format).
> Also included: no long dashes in captions or on-screen text, a 5-hour stuck-render timeout, automatic retry of
> temporary AI failures (3h, 6h, 12h), the free Kokoro voice (`TTS_ENGINE` = `kokoro` in GitHub Variables),
> and a clear error if `NETLIFY_URL` or `WORKER_SECRET` is missing in GitHub.
>
> **After deploying:** in Netlify, set `DEFAULT_PLATFORMS` and `AUTO_SELECT_PLATFORMS` to your two platform
> names (facebook and instagram, lower case, comma separated). Old values that still list youtube are ignored,
> which can leave Instagram switched off.

