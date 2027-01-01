<h1 align="center">PandaTube</h1>

<p align="center">
  <a href="https://github.com/xBandaku/PandaTube/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/xBandaku/PandaTube/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/xBandaku/PandaTube/releases/tag/v2026.12.31"><img alt="Latest release" src="https://img.shields.io/github/v/release/xBandaku/PandaTube"></a>
</p>

A collection of tweaks for hiding Shorts, disabling 'Video paused. Continue watching?', changing the number of videos per row and more!

Based on [yt-tweaks](https://github.com/pedrosouu/yt-tweaks) by pedrosouu, MIT

## Install

PandaTube is installed manually from the zip files on the [v2026.12.31 release](https://github.com/xBandaku/PandaTube/releases/tag/v2026.12.31). It is not published on a browser extension store.

Download the zip for your browser and unzip it into a folder:

- [pandatube-chrome.zip](https://github.com/xBandaku/PandaTube/releases/download/v2026.12.31/pandatube-chrome.zip) for Chrome 105 or later
- [pandatube-edge.zip](https://github.com/xBandaku/PandaTube/releases/download/v2026.12.31/pandatube-edge.zip) for Edge
- [pandatube-firefox.zip](https://github.com/xBandaku/PandaTube/releases/download/v2026.12.31/pandatube-firefox.zip) for Firefox 128 or later

### Chrome and Edge

1. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder, the one containing `manifest.json`.

### Firefox

1. Open `about:debugging` and select **This Firefox**.
2. Click **Load Temporary Add-on** and select `manifest.json` in the unzipped folder.

Firefox removes the temporary add-on when the browser restarts.

## Features

### Browsing and layout
- Change the number of videos per row / Change the size of thumbnails
- Video grid: Hide profile pictures/Decrease font size
- Show full video titles, full channel names and upload time
- Hide Shorts, Mixes, watched videos, upcoming videos and live streams (watched videos can be dimmed instead)
- Hide Shorts everywhere
- Hide irrelevant search results (For you, People also watched, Watch again etc.) and the search page's right sidebar
- Search results in Grid view
- Open search results in new tab
- More animations
- Compact left sidebar/header bar
- Channel page: Default to Videos tab
- YouTube logo: Redirect to Subscriptions
- Homepage: Hide topic bar and Latest YouTube posts
- Left sidebar: Hide Shorts button, Explore and More from YouTube
- Bring the red subscribe button back
- Show back to top button

### Blocking
- Channel blocker: hide videos from channels by name, @handle or ID
- Optional Block button when hovering a video card, and an optional **Block this channel** item in the browser context menu
- Keyword blocker: hide videos by title using substring, whole-word or restricted regular-expression matching

### Playback
- Default video quality / Auto HD/4k/8k / Quality cap
- Default video speed / Custom speeds for each channel / Remember playback speed for each channel
- Volume leveling, with per-channel overrides for quality, quality cap and volume leveling (overrides off by default)
- Quickly adjust playback speed, volume and zoom with the mouse wheel
- Seek the video with the mouse wheel / Add seek, speed and zoom buttons to the player
- Automatically enable fullscreen or Theater mode on watch pages (fullscreen takes priority)
- Fullscreen Theater mode
- Video focus
- Volume boost
- Mono audio
- Force original audio track
- Video screenshot / Video filters
- Zoom/flip/mirror/rotate video
- Pause the previous video when another starts playing
- Resume where you left off (off by default; playback positions are stored locally and can be cleared)
- Disable 'Video paused. Continue watching?'
- Disable auto-play next video in playlists
- Disable number keys shortcuts
- Auto-scroll Shorts / Disable Shorts looping
- Pin video while scrolling / Picture-in-Picture, including auto PiP on tab change
- Show video remaining time
- Hide video controls on pause
- Always show progress bar / Custom progress bar, Nyan cat and lightsaber styles

### Watch page
- Auto-expand video description
- Auto-expand long comments
- Comments sorted by newest by default
- Show comments in sidebar, with options to hide the sidebar comment field and header
- Disable auto-opening of live chat
- Use 'Live chat' by default instead of 'Top chat' in live stream/replay
- Allow opening channels from the sidebar
- Hide end cards and buttons Share, Download, Clip, Thanks and Save

### Shortcuts and settings
- Like/dislike hotkeys
- Navigation hotkeys (Home, Subscriptions, Shorts, Watch Later)
- Video playback hotkeys (Seek, undo seek, change volume, speed and quality, toggle loop, transcript and PiP)
- Configurable keyboard shortcuts for speed, Theater mode, SponsorBlock skip, and volume leveling (off by default)
- Scroll to top hotkey
- Over 100 YouTube themes, with separate dark and light themes
- Custom CSS/JavaScript
- SponsorBlock segment skipping or muting (off by default)
- Return YouTube Dislike counts (off by default)
- DeArrow community titles and thumbnails on video cards and the watch page (off by default)
- Toolbar popup with quick toggles for hiding Shorts, channel and keyword blockers, SponsorBlock, Return YouTube Dislike, auto max quality, volume leveling, auto-fullscreen and auto-theater, plus **Pause all on this site**
- Export and import settings, including blocked channel and keyword lists and keyboard shortcuts, as a versioned JSON file with an import preview
- PandaTube theme for the options page and popup, with a custom accent color
- Options available in English, German and Brazilian Portuguese

## Community APIs and attribution

SponsorBlock, Return YouTube Dislike and DeArrow are optional and disabled until you turn them on in the options page.

- SponsorBlock lookups use the privacy-preserving hash-prefix endpoint `GET https://sponsor.ajay.app/api/skipSegments/{sha256Prefix}` and send only a 5-character prefix of the SHA-256 hash of the video ID, plus a fixed category list. Segment data is provided by [SponsorBlock](https://sponsor.ajay.app/) and licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Dislike counts use `GET https://returnyoutubedislikeapi.com/votes?videoId={videoId}` and send only the video ID. Counts come from [Return YouTube Dislike](https://returnyoutubedislike.com/). Third-party use of that API requires attribution and is subject to the [usage rights](https://returnyoutubedislike.com/docs/usage-rights) (rate limits of 100 requests per minute and 10,000 per day). Dislike figures can be estimates.

- DeArrow lookups use the hash-prefix endpoint `GET https://sponsor.ajay.app/api/branding/{sha256Prefix}` and send only a 4-character prefix of the SHA-256 hash of each video ID shown on the page. Replacement thumbnails are loaded from `https://dearrow-thumb.ajay.app/api/v1/getThumbnail`, which receives the video ID and the chosen timestamp. Titles and thumbnails are provided by [DeArrow](https://dearrow.ajay.app/) and licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Only submissions that are locked or have at least 0 votes are used, and nothing changes when a video has no community data.

Responses are cached locally: 30 minutes for SponsorBlock and DeArrow and 10 minutes for Return YouTube Dislike, with up to 64 entries. Requests back off when either service responds with HTTP 429.

No submissions, user IDs, analytics, or tracking are used.

Privacy policy: [https://xbandaku.github.io/PandaTube/privacy.html](https://xbandaku.github.io/PandaTube/privacy.html)

## Build

PandaTube uses one Manifest V3 base file, `src/manifest.json`, plus small per-browser overrides in `manifests/`. The build writes unpacked extensions and zip files for Chrome, Edge, and Firefox.

```bash
node scripts/build.js
```

Outputs:

- `dist/chrome` and `dist/pandatube-chrome.zip`
- `dist/edge` and `dist/pandatube-edge.zip`
- `dist/firefox` and `dist/pandatube-firefox.zip`

Load `dist/chrome` or `dist/edge` as an unpacked extension. Load `dist/firefox/manifest.json` as a temporary add-on in Firefox.

Zip files are reproducible. Entries are sorted, zip file permissions are fixed at `0644` (the build sets unpacked directories to `0755`), and timestamps come from `SOURCE_DATE_EPOCH` when that variable is set, otherwise from the last commit time. Running `node scripts/build.js` twice produces identical SHA-256 hashes for the three zip files.

Optional lint, using the free `web-ext` tool:

```bash
npx --yes web-ext lint --source-dir dist/firefox
```

The [CI workflow](.github/workflows/ci.yml) runs on pull requests and on pushes to `main`. The workflow uses Node 24, runs `npm ci`, `npm test`, `node scripts/build.js`, and `npx web-ext lint --source-dir dist/firefox`, then rebuilds and compares the zip SHA-256 hashes. Lint errors fail the job; warnings do not. The three zip files are uploaded as workflow artifacts.

Store listing text lives in [`store/`](store/). Submission steps are in [`store/SUBMISSION.md`](store/SUBMISSION.md). Fill in any store and donation URLs before publishing to a store. Nothing in this repository publishes the extension or creates store accounts.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT License](LICENSE.txt), Copyright (c) 2023 Pedro. PandaTube is based on [yt-tweaks](https://github.com/pedrosouu/yt-tweaks) by pedrosouu.
