# PandaTube store listings

Ready-to-submit listing text for Chrome, Firefox, and Edge lives in this folder. Screenshots are in [`screenshots/`](screenshots/) at 1280x800, captured from a local integration of the Cleanup, Playback, Polish, and Community packs:

- `01-options-video-grid.png`
- `02-cleanup-options.png`
- `03-playback-options.png`
- `04-community-options.png`
- `05-polish-appearance.png`

Nothing here publishes the extension or creates store accounts. Fill in the remaining TODO store and donation URLs in the repository before you submit. Submission steps are in [`SUBMISSION.md`](SUBMISSION.md).

## Fees

- Chrome Web Store: one-time **$5** developer registration fee.
- Firefox Add-ons (AMO): free.
- Microsoft Edge Add-ons: free.

## Build artifacts

```bash
node scripts/build.js
```

Upload:

- Chrome: `dist/pandatube-chrome.zip`
- Edge: `dist/pandatube-edge.zip`
- Firefox: `dist/pandatube-firefox.zip`

Optional Firefox lint with the free `web-ext` tool:

```bash
npx --yes web-ext lint --source-dir dist/firefox
```

## Placeholders to replace

- `<!-- TODO: PandaTube Chrome Web Store URL -->`
- `<!-- TODO: PandaTube Firefox Add-ons URL -->`
- `<!-- TODO: PandaTube Edge Add-ons URL -->`
- `<!-- TODO: PandaTube donation URL -->`
- Chrome, Edge, and Firefox review URLs in `src/options/options.html`
- Privacy policy URL: `https://xbandaku.github.io/PandaTube/privacy.html`

## Listing files

- [Chrome Web Store](chrome.md)
- [Firefox Add-ons](firefox.md)
- [Microsoft Edge Add-ons](edge.md)
