# Chrome Web Store listing

## Name

PandaTube

## Short description

Hide Shorts, change the video grid, tweak playback, and customize YouTube. Local settings, no account required.

Character count: 108 / 132

## Category

Productivity

## Language

English

## Single-purpose statement

PandaTube customizes the YouTube website. It changes layout, playback, and on-page controls on youtube.com according to options the user turns on.

## Detailed description

PandaTube is a collection of optional tweaks for YouTube in the browser.

Use it to change how many videos appear in each row, hide Shorts and other feed items, compact the sidebar, set a default playback speed or quality, and apply one of more than 100 YouTube themes. Every tweak can be turned on or off from the options page or the toolbar popup.

When the Cleanup, Playback, Polish, and Community packs are included, PandaTube can also:

- Hide Shorts across feeds, search, channels, and the sidebar
- Block channels or title keywords
- Remember playback speed per channel, pick the highest quality, level volume, and reapply Theater mode
- Export and import a JSON settings backup, and use a PandaTube options theme
- Skip SponsorBlock segments and show Return YouTube Dislike counts

SponsorBlock and Return YouTube Dislike stay off until you enable them.

PandaTube stores settings in the browser. It does not require a PandaTube account.

Based on yt-tweaks by pedrosouu, MIT.

## Privacy

PandaTube does not run analytics, create user accounts, or sell data.

Settings stay in the browser's extension storage.

On a plain PandaTube install, the extension only changes pages on `https://www.youtube.com/*`.

If the Community pack is included and you turn those options on:

- SponsorBlock: PandaTube sends a 5-character prefix of the SHA-256 hash of the current video ID to `https://sponsor.ajay.app/api/skipSegments/{sha256Prefix}`, plus a fixed category list. The raw video ID is not sent.
- Return YouTube Dislike: PandaTube sends the current video ID to `https://returnyoutubedislikeapi.com/votes?videoId={videoId}`.

Those requests happen only after you enable the matching option. No submissions, user IDs, or tracking identifiers are sent.

Privacy policy URL: `https://xbandaku.github.io/PandaTube/privacy.html`

## Permissions justification

- `storage`: Saves the options you choose so they persist between visits.
- `contextMenus`: Adds an optional Block this channel item to the browser context menu on YouTube. The item stays hidden until you turn that option on.
- Host access to `https://www.youtube.com/*`: Content scripts need to read and adjust the YouTube page in order to apply the tweaks you enable.
- Host access to `https://sponsor.ajay.app/*` (Community pack): Lets the optional SponsorBlock feature look up skip segments with a hash prefix.
- Host access to `https://returnyoutubedislikeapi.com/*` (Community pack): Lets the optional Return YouTube Dislike feature fetch dislike counts for the current video.

No other host permissions are requested. The extension does not request tabs, history, cookies, or identity permissions.

## Screenshots

Use the 1280x800 PNG files in `store/screenshots/`. Chrome accepts up to 5 screenshots.

## Package

`dist/pandatube-chrome.zip`
