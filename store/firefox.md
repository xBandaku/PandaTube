# Firefox Add-ons listing

## Name

PandaTube

## Summary

Hide Shorts, change the video grid, tweak playback, and customize YouTube. Local settings, no account required.

## Categories

Photos, Music & Videos
Search Tools

AMO allows up to two categories.

## Add-on ID

`pandatube@xbandaku`

This ID is unique to PandaTube. It is not the yt-tweaks AMO ID.

## License

MIT

## Single-purpose statement

PandaTube customizes the YouTube website. It changes layout, playback, and on-page controls on youtube.com according to options the user turns on.

## Description

PandaTube is a collection of optional tweaks for YouTube in Firefox.

Change the number of videos per row, hide Shorts and other feed items, compact the sidebar, set a default playback speed or quality, and apply YouTube themes. Each tweak has its own on/off option.

When the Cleanup, Playback, Polish, and Community packs are included, PandaTube can also hide Shorts everywhere, block channels or keywords, remember per-channel speed, pick the highest quality, level volume, reapply Theater mode, export JSON settings, and optionally use SponsorBlock and Return YouTube Dislike.

SponsorBlock and Return YouTube Dislike stay off until you enable them.

Settings are stored in the browser. PandaTube does not require an account.

Based on yt-tweaks by pedrosouu, MIT.

## Privacy

PandaTube does not run analytics, create user accounts, or sell data.

Settings stay in Firefox extension storage.

The base extension only works on `https://www.youtube.com/*`.

If the Community pack is included and you turn those options on:

- SponsorBlock receives a 5-character SHA-256 prefix of the video ID, not the raw ID.
- Return YouTube Dislike receives the current video ID.

Those requests are optional and off by default. No submissions or tracking IDs are sent.

PandaTube does not collect or transmit personal data to the developer. Optional Community lookups go to the third-party APIs named above, and only after you enable them. Before submitting to AMO, declare those optional transfers in `data_collection_permissions` as described in [`SUBMISSION.md`](SUBMISSION.md).

Privacy policy URL: `https://xbandaku.github.io/PandaTube/privacy.html`

## Permissions justification

- `storage`: Saves your PandaTube options.
- `contextMenus`: Optional Block this channel item on YouTube. Hidden until you enable the matching Cleanup option.
- Access to `https://www.youtube.com/*`: Needed so content scripts can apply the tweaks you enable on YouTube.
- Access to `https://sponsor.ajay.app/*` (Community pack): Optional SponsorBlock segment lookup.
- Access to `https://returnyoutubedislikeapi.com/*` (Community pack): Optional dislike-count lookup.

## Screenshots

Use the 1280x800 PNG files in `store/screenshots/`.

## Package

`dist/pandatube-firefox.zip`

## Notes for reviewers

The source is plain JavaScript, HTML, and CSS. There is no bundler and no remote code. `node scripts/build.js` copies `src/` and merges `manifests/firefox.json` into the Firefox manifest.
