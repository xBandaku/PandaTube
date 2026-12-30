ytTweaks.tweaks.push(function (settings) {
    if (!settings.hideShortsEverywhere) return;

    ytTweaks.sheet.textContent += `
    ytd-rich-section-renderer:has([is-shorts]),
    ytd-rich-shelf-renderer[is-shorts],
    ytd-reel-shelf-renderer,
    grid-shelf-view-model:has([href*="/shorts/"]),
    ytd-rich-item-renderer:has([href*="/shorts/"]),
    ytd-video-renderer:has([href*="/shorts/"]),
    ytd-grid-video-renderer:has([href*="/shorts/"]),
    ytd-compact-video-renderer:has([href*="/shorts/"]),
    yt-lockup-view-model:has([href*="/shorts/"]),
    ytd-reel-item-renderer,
    ytm-shorts-lockup-view-model,
    ytd-guide-entry-renderer:has(a[href^="/shorts"]),
    ytd-mini-guide-entry-renderer:has(a[href^="/shorts"]),
    ytd-guide-entry-renderer:has([d="m13.467 1.19-8 4.7a5 5 0 00-.255 8.46 5 5 0 005.32 8.462l8-4.7a5 5 0 00.258-8.462 5 5 0 001.641-6.464l-.12-.217a5 5 0 00-6.844-1.78m5.12 2.79a2.999 2.999 0 01-1.067 4.107l-1.327.78a1 1 0 00.096 1.775l.943.423a3 3 0 01.288 5.323l-8 4.7a3 3 0 01-3.039-5.173l1.327-.78a1 1 0 00-.097-1.775l-.942-.423a3 3 0 01-.288-5.323l8-4.7a3 3 0 014.106 1.066ZM15 12l-5-3v6l5-3Z"]),
    [page-subtype="channels"] yt-tab-shape[tab-title="Shorts"],
    [page-subtype="channels"] yt-tab-shape[tab-title="shorts"],
    [page-subtype="channels"] tp-yt-paper-tab:has(a[href$="/shorts"]),
    [page-subtype="channels"] yt-tab-group-shape a[href$="/shorts"],
    [page-subtype="channels"] ytd-rich-grid-renderer[is-shorts-grid] {
      display: none !important;
    }
    `;
});
