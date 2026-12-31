<h1 align="center">PandaTube</h1>

A collection of tweaks for hiding Shorts, disabling 'Video paused. Continue watching?', changing the number of videos per row and more!

Based on [yt-tweaks](https://github.com/pedrosouu/yt-tweaks) by pedrosouu, MIT

<p align="center">
  <!-- TODO: PandaTube Firefox Add-ons URL -->
  <a href="https://TODO.invalid/pandatube-firefox"><img alt="Get it for Firefox" src="./images/firefox-addons-banner.png"/></a>
  <!-- TODO: PandaTube Chrome Web Store URL -->
  <a href="https://TODO.invalid/pandatube-chrome"><img alt="Get it for Chrome/Brave/Opera/Vivaldi" src="./images/cws-banner.png"/></a>
  <!-- TODO: PandaTube Edge Add-ons URL -->
  <a href="https://TODO.invalid/pandatube-edge"><img alt="Get it for Edge" src="./images/edge-addons-banner.png"/></a>
</p>

## Features
- Change the number of videos per row / Change the size of thumbnails
- Video grid: Hide profile pictures/Decrease font size
- Show full video titles
- Show full channel name and upload time
- Hide Shorts, Mixes, watched videos, upcoming videos and live streams
- Hide irrelevant search results (For you, People also watched, Previously watched etc.)
- Search results in Grid view
- More animations
- Compact left sidebar/header bar
- Channel page: Default to Videos tab
- Open search results in new tab
- YouTube logo: Redirect to Subscriptions
- Homepage: Hide topic bar and Latest YouTube posts
- Auto-expand comments
- Disable auto-opening of live chat
- Use 'Live chat' by default instead of 'Top chat' in live stream/replay
- Comments sorted by newest by default
- Show comments in sidebar
- Like/dislike hotkeys
- Auto-expand video description
- Default video quality / Auto HD/4k/8k
- Default video speed
- Custom speeds for each channel / Per-channel video speed
- Per-channel quality, quality cap, and volume leveling
- Quickly adjust playback speed and volume with the mouse wheel
- Seek the video with the mouse wheel
- Video focus
- Volume boost
- Mono audio
- Force original audio track
- Video screenshot
- Zoom/flip/mirror/rotate video
- Pause the previous video when another starts playing
- Resume where you left off (off by default; local playback positions only)
- Disable 'Video paused. Continue watching?'
- Disable auto-play next video in playlists
- Disable number keys shortcuts
- Auto-scroll Shorts
- Disable/stop Shorts looping
- Pin video while scrolling
- Show video remaining time
- Hide video controls on pause
- Always show progress bar
- Fullscreen Theater mode
- Nyan cat progress bar
- Bring the red subscribe button back
- Watch page: Allow opening channels from the sidebar
- Watch page: Hide end cards and buttons Share, Download, Clip, Thanks and Save
- Left sidebar: Hide Shorts button, Explore and More from YouTube
- Hide Shorts everywhere
- Channel blocker and keyword blocker
- Navigation hotkeys (Home, Subscriptions, Shorts)
- Video playback hotkeys (Seek, undo seek, change volume, speed and quality, toggle loop)
- Configurable keyboard shortcuts for speed, Theater mode, SponsorBlock skip, and volume leveling (off by default)
- Scroll to top hotkey
- Show back to top button
- Over 100 YouTube themes
- Custom CSS/JavaScript
- SponsorBlock segment skipping (off by default)
- Return YouTube Dislike counts (off by default)
- Export and import settings as a versioned JSON file
- PandaTube theme for the options page and popup, with a custom accent color
- Quick toggles in the toolbar popup, including a per-site pause-all switch and auto-fullscreen

## Community APIs and attribution

SponsorBlock and Return YouTube Dislike are optional and disabled until you turn them on in the options page.

- SponsorBlock lookups use the privacy-preserving hash-prefix endpoint `GET https://sponsor.ajay.app/api/skipSegments/{sha256Prefix}` and send only a 5-character prefix of the SHA-256 hash of the video ID, plus a fixed category list. Segment data is provided by [SponsorBlock](https://sponsor.ajay.app/) and licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Dislike counts use `GET https://returnyoutubedislikeapi.com/votes?videoId={videoId}` and send only the video ID. Counts come from [Return YouTube Dislike](https://returnyoutubedislike.com/). Third-party use of that API requires attribution and is subject to the [usage rights](https://returnyoutubedislike.com/docs/usage-rights) (rate limits of 100 requests per minute and 10,000 per day). Dislike figures can be estimates.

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

Load `dist/chrome` or `dist/edge` as an unpacked extension. Load any file from `dist/firefox` as a temporary add-on.

Zip files are reproducible. Entries are sorted, permissions are fixed at `0644` for files and `0755` for directories, and timestamps come from `SOURCE_DATE_EPOCH` when that variable is set, otherwise from the last commit time. Running `node scripts/build.js` twice produces identical SHA-256 hashes for the three zip files.

Optional lint, using the free `web-ext` tool:

```bash
npx --yes web-ext lint --source-dir dist/firefox
```

GitHub Actions runs CI on pull requests and on pushes to `main`. The workflow uses Node 24, runs `npm ci`, `npm test`, `node scripts/build.js`, and `npx web-ext lint --source-dir dist/firefox`, then rebuilds and compares the zip SHA-256 hashes. Lint errors fail the job; warnings do not. The three zip files are uploaded as workflow artifacts.

Store listing text lives in [`store/`](store/). Submission steps are in [`store/SUBMISSION.md`](store/SUBMISSION.md). Fill in the TODO store and donation URLs before publishing. Nothing in this repository publishes the extension or creates store accounts.
