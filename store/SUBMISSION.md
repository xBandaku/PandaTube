# Store submission checklist

This checklist is for submitting the zips built by `node scripts/build.js`. It does not create store accounts, pay fees, or upload packages.

Privacy policy URL for every store:

`https://xbandaku.github.io/PandaTube/privacy.html`

That URL is served by GitHub Pages from the `/docs` folder on `main` after this change is merged. Confirm the page loads before you paste the URL into a store dashboard.

Leave the Chrome, Firefox, Edge, and donation URL placeholders unchanged until those listings exist.

## Before you submit

1. Build the packages:

   ```bash
   node scripts/build.js
   ```

2. Upload these files:
   - Firefox: `dist/pandatube-firefox.zip`
   - Edge: `dist/pandatube-edge.zip`
   - Chrome: `dist/pandatube-chrome.zip`

3. Use the listing text already written in this folder:
   - Firefox: [`firefox.md`](firefox.md)
   - Edge: [`edge.md`](edge.md)
   - Chrome: [`chrome.md`](chrome.md)

4. Use the 1280×800 PNG screenshots in [`screenshots/`](screenshots/):
   - `01-options-video-grid.png`
   - `02-cleanup-options.png`
   - `03-playback-options.png`
   - `04-community-options.png`
   - `05-polish-appearance.png`

5. Use this permission justification on every store:

   - `storage`: Saves the options you choose so they persist between visits.
   - `contextMenus`: Adds an optional Block this channel item on YouTube. The item stays hidden until you turn that option on.
   - Host access to `https://www.youtube.com/*`: Content scripts need to read and adjust the YouTube page in order to apply the tweaks you enable.
   - Host access to `https://sponsor.ajay.app/*`: Lets the optional SponsorBlock feature look up skip segments with a 5-character SHA-256 prefix of the video ID.
   - Host access to `https://returnyoutubedislikeapi.com/*`: Lets the optional Return YouTube Dislike feature fetch dislike counts for the current video.

   The extension does not request tabs, history, cookies, or identity permissions.

6. Use these data-collection disclosures. They match [`docs/privacy.html`](../docs/privacy.html):
   - Settings, block lists, optional local watch history, custom CSS, and custom JavaScript stay in local extension storage.
   - Content scripts read YouTube pages locally to apply tweaks.
   - SponsorBlock is off by default. When enabled, only a 5-character SHA-256 prefix of the video ID, plus a fixed category list, is sent to `sponsor.ajay.app`.
   - Return YouTube Dislike is off by default. When enabled, the current video ID is sent to `returnyoutubedislikeapi.com`.
   - No analytics, no tracking, no accounts, and no sale of data.
   - Contact: [GitHub issues](https://github.com/xBandaku/PandaTube/issues).

## Firefox Add-ons (AMO) — free

Official docs:

- Submit: https://extensionworkshop.com/documentation/publish/submitting-an-add-on/
- Signing and review: https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/
- Source code: https://extensionworkshop.com/documentation/publish/source-code-submission/
- Data consent: https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
- Listing copy: https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/
- Policies: https://extensionworkshop.com/documentation/publish/add-on-policies/

AMO does not charge a listing fee. Create a Mozilla account only when you are ready to submit. This repository does not create that account.

### Checklist

1. Open the [Add-ons Developer Hub](https://addons.mozilla.org/developers/) and choose **Submit a New Add-on**.
2. Choose listing **On this site**.
3. Upload `dist/pandatube-firefox.zip`.
4. Select desktop platforms. PandaTube is not packaged for Firefox for Android.
5. Source code:
   - The Firefox zip is unminified JavaScript, HTML, and CSS copied from `src/`, with `manifests/firefox.json` merged into the manifest.
   - There is no bundler, minifier, or remote code.
   - AMO requires a source package when the uploaded code was minified, bundled, templated, or otherwise generated. See the source-code docs above.
   - If the reviewer still asks for sources, upload a zip of this repository and give these build instructions:
     - Node.js is required. The default AMO reviewer environment currently documents Ubuntu, Node, and npm; state the Node version you used if it differs.
     - `node scripts/build.js`
     - Compare `dist/firefox` with the uploaded add-on. The build uses only Node built-ins.
   - Do not upload `node_modules/`. Tests use `jsdom`, which is not shipped in the extension.
6. Fill the listing from [`firefox.md`](firefox.md):
   - Name: PandaTube
   - Summary: the Summary section
   - Description: the Description section
   - Categories: Photos, Music & Videos; Search Tools
   - License: MIT
   - Add-on ID is already `pandatube@xbandaku` in the package
7. Screenshots: upload the five 1280×800 PNGs from [`screenshots/`](screenshots/). AMO recommends 1280×800.
8. Check **This add-on has a privacy policy** and paste `https://xbandaku.github.io/PandaTube/privacy.html`. AMO requires a privacy policy when any data is transmitted from the user’s device. Optional Community lookups transmit data after the user turns them on.
9. Support website: `https://github.com/xBandaku/PandaTube/issues`
10. Notes for reviewers: paste the reviewer notes from [`firefox.md`](firefox.md), plus the permission justifications and data-collection disclosures above.
11. Data collection:
    - Mozilla defines data transmission as any data handled outside the add-on or the local browser. Optional Community lookups transmit video identifiers after the user turns them on.
    - If an extension only transmits optional data, Mozilla’s data-consent docs say to declare `"required": ["none"]` and list the optional types. Video identifiers sent only after opt-in map most closely to `websiteContent` or `browsingActivity`.
    - The current Firefox package still declares only `data_collection_permissions.required: ["none"]`. Do not submit to AMO until the manifest lists those optional types and the add-on provides the consent handling Mozilla requires. PandaTube currently supports Firefox 128, while built-in data-collection consent starts at Firefox 140, so older Firefox versions need the custom consent experience described in the same docs.
    - Keep the AMO listing, manifest, and privacy policy consistent.
12. Submit the version.

### Expected review time

From the signing and distribution overview: automated validation happens first, and “It can take up to 24 hours for your submission to be signed and published, or longer if your submission is selected for manual review.” Manual review can also happen later.

## Microsoft Edge Add-ons — free

Official docs:

- Register: https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/create-dev-account
- Publish: https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension
- Review: https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/add-ons-curation

Microsoft states: “There is no registration fee for submitting extensions to the Microsoft Edge program.” Create a Partner Center account only when you are ready to submit. This repository does not create that account.

### Checklist

1. Register at [Partner Center](https://partner.microsoft.com/dashboard) if needed, then create a new extension.
2. Upload `dist/pandatube-edge.zip`.
3. Availability: choose the markets you want. Public visibility is the usual choice for a store listing.
4. Properties: Productivity, matching [`edge.md`](edge.md).
5. Privacy page:
   - Single purpose: the single-purpose statement in [`edge.md`](edge.md)
   - Permission justification: the list in the “Before you submit” section
   - Remote code: **No, I am not using remote code.** Custom JavaScript is entered by the user and stored locally. The package does not load remote scripts.
   - Data usage: disclose website content used locally on YouTube, and web history / website content transmitted only when the user enables SponsorBlock or Return YouTube Dislike. Certify limited use. Keep this consistent with the privacy policy.
   - Privacy policy URL: `https://xbandaku.github.io/PandaTube/privacy.html`
6. Store listing from [`edge.md`](edge.md):
   - Description
   - Search terms: YouTube, Shorts, theater mode, playback speed, themes
7. Screenshots: Edge accepts up to 6 screenshots at 1280×800 or 640×480. Upload the five PNGs in [`screenshots/`](screenshots/).
8. Notes for certification: paste the certification notes from [`edge.md`](edge.md), and say that SponsorBlock and Return YouTube Dislike stay off until enabled on the Community tab.
9. Publish.

### Expected review time

From the Edge publish docs: “The certification process can take up to seven business days after you submit the extension.”

## Chrome Web Store — $5 one-time fee

Official docs:

- Register: https://developer.chrome.com/docs/webstore/register
- Fee amount: https://blog.chromium.org/2020/03/new-developer-dashboard-and.html
- Publish: https://developer.chrome.com/docs/webstore/publish
- Listing: https://developer.chrome.com/docs/webstore/cws-dashboard-listing
- Privacy fields: https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- User data: https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
- Review: https://developer.chrome.com/docs/webstore/review-process

Chrome requires a developer account and a one-time registration fee. The registration page says you must “pay a one-time registration fee.” The Chromium blog states: “The Chrome Web Store charges a $5.00 fee to register as a Chrome Web Store developer.” Pay that fee only when you are ready to submit. This repository does not create the account or pay the fee.

### Checklist

1. Register at the [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole) and pay the one-time fee if the account is new.
2. Add a new item and upload `dist/pandatube-chrome.zip`.
3. Store listing from [`chrome.md`](chrome.md):
   - Description
   - Category: Productivity
   - Language: English
   - Homepage: `https://xbandaku.github.io/PandaTube/`
   - Support: `https://github.com/xBandaku/PandaTube/issues`
4. Graphic assets:
   - Store icon: `src/icons/icon-128.png` (128×128)
   - Screenshots: Chrome requires at least one 1280×800 or 640×400 screenshot and accepts up to 5. Upload the five PNGs in [`screenshots/`](screenshots/).
5. Privacy tab:
   - Single purpose: the single-purpose statement in [`chrome.md`](chrome.md)
   - Permission justification: the list in the “Before you submit” section
   - Data usage: Chrome requires disclosure even when data is processed locally. Disclose website content read on YouTube, and web history / website content transmitted only when SponsorBlock or Return YouTube Dislike is enabled. Certify Limited Use. The privacy policy includes the Limited Use statement.
   - Privacy policy URL: `https://xbandaku.github.io/PandaTube/privacy.html`
6. Distribution: public, unless you intend a different audience.
7. Submit for review.

### Expected review time

From the Chrome review-process docs: “For most extensions, review is completed within a few days, but it can take up to a few weeks.” If an item is pending review for more than three weeks, the same page says to contact developer support.

## After approval

When a store listing is live, replace the matching TODO store URL in `README.md` and `src/options/options.html`. Do not replace the donation placeholder until a real donation URL exists.
