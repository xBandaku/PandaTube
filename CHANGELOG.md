# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Calendar Versioning](https://calver.org/).

## Unreleased

## v2027.01.02
## New
- Optional DeArrow titles and thumbnails on video cards and the watch page (#24)
  - Off by default; enable it under Options → Community
  - Titles and thumbnails can be toggled separately, and turning DeArrow off restores YouTube's originals

## Changed
- Firefox builds use an MV3 event page, require Firefox 140 and Firefox for Android 142, and build the per-channel overrides list with DOM methods so AMO validation reports no warnings (#25)
- Refreshed the README installation instructions and download links (#22, #23)

## v2026.12.31
## New
- Upgraded channel and keyword blockers (#13)
  - Keyword blocker match modes: substring, whole word, and safe regular expressions
  - Block a channel from a video card with an optional hover button or context menu item
  - Import and export blocked channel and keyword lists in the settings backup
- Quick toggles in the toolbar popup, including a per-site pause-all switch (#16)
  - Auto-fullscreen quick toggle in the toolbar popup (#20)
- Configurable keyboard shortcuts for speed, Theater mode, SponsorBlock skip, and volume leveling (#12)
- Privacy policy and GitHub Pages landing page, and a store submission checklist (#15)
  - Privacy policy: https://xbandaku.github.io/PandaTube/privacy.html
- Per-channel quality, quality cap, and volume leveling overrides (#17)
- Resume where you left off, with a local playback-position history and a clear-history button (#14)
- Hide watched videos continues to use the existing per-feed hide and dim options (#14)

## Changed
- Hardened DOM insertion, SponsorBlock skipping, and community API caching (#10)
- Added CI with reproducible extension zips for Chrome, Edge and Firefox (#9)

## v2026.12.30
## New
- Automatically enable fullscreen on watch pages

## Changed
- Added a CI workflow that runs the test suite, builds the Chrome, Edge and Firefox zips, and lints the Firefox build on pull requests and pushes to `main`.


## v2026.12.29
## New
- Rebrand the extension from YT Tweaks to PandaTube
- Hide Shorts everywhere
- Channel blocker
- Keyword blocker
- Remember playback speed for each channel
- Per-channel quality, quality cap, and volume leveling
- Automatically use the highest quality
- Volume leveling
- Reapply Theater mode on later watch-page navigations
- Export and import settings as a versioned JSON file
- PandaTube theme for the options page and popup, with a custom accent color
- Refined PandaTube icons
- SponsorBlock segment skipping through the public SponsorBlock API
- Return YouTube Dislike counts next to the dislike button
- Chrome, Edge, and Firefox MV3 builds from one base manifest
- Store listing text and 1280x800 screenshots

## Fixed
- Explicit default video quality stays ahead of auto max quality
- Volume leveling uses unity gain when loudness metadata is missing
- Volume leveling, boost, and mono keep a fixed audio graph order
- Applying a default channel speed is not saved as a channel preference

## v2026.12.19
## Fixed
- Compact left sidebar after recent yt change

## v2026.10.26
## New feature
- Automatically enable Theater mode

## Fixed
- Toggling video's transcript

## v2026.10.23
## New
- Option to keep auto-scrolling Shorts when the comments/description panel is opened

## Fixed
- Ads not being skipped when auto-scrolling Shorts
- Homepage skeleton not reflecting number of videos per row setting

## v2026.10.20
## Fixed
- Video becoming darker with end cards set to 'Auto-hide' and no cards visible

## Changed
- Video filters button icon

## v2026.10.15
## New
- Video filters feature
- Video player: 'Seek forward button' and 'Seek backward button' options
- Video player: 'Increase speed button', 'Dcrease speed button' and 'Normal speed button' options
- Video player: 'Zoom in button', 'Zoom out button' and 'Cancel zoom button' options
- Video player: Options for hiding added buttons
- German localization support by @NoXPhasma

## v2026.9.8
## New
- Added pt-BR localization support

## Fixed
- Placement of button that shows search results in new tab
- Not hiding/dimming watched videos in search page
- Not hiding shorts button in left sidebar in a few YT languages
- NordPass extension preventing YT Tweaks from working

## v2026.8.10
## New feature
- Default live chat view

## v2026.7.30
## New feature
- Set a hotkey to toggle the video's transcript

## Fixed
- Fix not showing newest comments by default when accessing the URL of a comment

## v2026.7.27
## New features
- Disable auto-opening of live chat
- Set a hotkey to navigate to Watch Later page

## v2026.7.15
## Changed
- Options menu: Added global search back

## v2026.7.12
## New
- Sidebar comments: Options to hide comment field and header

## v2026.7.8
## New feature
- Default sorting of comments

## v2026.6.29
## New features
- Auto PiP on tab change
- Toggle PiP hotkey
- Disable Shorts looping

## Fixed
- Sidebar comments: Fixes and improvements
- Size of buttons in watch page when hiding their labels

## v2026.6.24
## Fixed
- Themes: Minor fixes

## v2026.6.23
### Fixed
- Rotated video not using all the available space on vertical monitors
- Conflicts between rotating and flipping a video
- Layout issues with compact header bar

## v2026.6.11
### Fixed
- Lightsaber progress bar
- Rotate video: Incorrect scaling down of some videos