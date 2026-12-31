# Microsoft Edge Add-ons listing

## Name

PandaTube

## Short description

Hide Shorts, change the video grid, tweak playback, and customize YouTube. Local settings, no account required.

## Category

Productivity

## Single-purpose statement

PandaTube customizes the YouTube website. It changes layout, playback, and on-page controls on youtube.com according to options the user turns on.

## Description

PandaTube is a collection of optional tweaks for YouTube in Microsoft Edge.

You can change how many videos appear in each row, hide Shorts, Mixes, watched videos, and other feed items, compact the left sidebar and header, open search results in a new tab, set a default video quality or speed, boost or reshape audio, take a video screenshot, and apply one of more than 100 YouTube themes. Custom CSS and JavaScript are available if you want them. Every option can be turned off.

When the Cleanup, Playback, Polish, and Community packs are included, PandaTube can also hide Shorts across YouTube, block channels or title keywords, remember playback speed for each channel, automatically choose the highest quality, level volume, reapply Theater mode on later videos, export and import a versioned JSON settings file, and use a PandaTube theme on the options page. SponsorBlock segment skipping and Return YouTube Dislike counts are available as optional Community features and stay off until you enable them.

PandaTube keeps your choices in the browser. It does not ask you to create an account.

Based on yt-tweaks by pedrosouu, MIT.

This description is written to meet the Edge Add-ons minimum of 250 characters.

## Privacy

PandaTube does not run analytics, create user accounts, or sell data. Settings stay in Edge extension storage.

The extension runs on `https://www.youtube.com/*`.

If the Community pack is included and you enable those options:

- SponsorBlock: a 5-character SHA-256 prefix of the video ID is sent to `https://sponsor.ajay.app`. The raw video ID is not sent.
- Return YouTube Dislike: the current video ID is sent to `https://returnyoutubedislikeapi.com`.

No submissions, user IDs, analytics, or tracking identifiers are sent.

Privacy policy URL: `https://xbandaku.github.io/PandaTube/privacy.html`

## Permissions justification

- `storage`: Saves the options you choose.
- `contextMenus`: Optional Block this channel item on YouTube. Hidden until you enable the matching Cleanup option.
- Host access to `https://www.youtube.com/*`: Content scripts apply the tweaks you enable on YouTube pages.
- Host access to `https://sponsor.ajay.app/*` (Community pack): Optional SponsorBlock lookups.
- Host access to `https://returnyoutubedislikeapi.com/*` (Community pack): Optional dislike-count lookups.

The extension does not request tabs, history, cookies, or identity permissions.

## Search terms

YouTube, Shorts, theater mode, playback speed, themes

## Screenshots

Use the 1280x800 PNG files in `store/screenshots/`. Edge accepts up to 6 screenshots at 1280x800.

## Package

`dist/pandatube-edge.zip`

## Certification notes

The submitted zip is produced by `node scripts/build.js`. The Edge manifest is the shared MV3 base with `browser_specific_settings` removed. Source is unminified.
