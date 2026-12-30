Thanks for considering contributing to PandaTube!

Feature contributions are unlikely to be accepted since there are already many features to maintain, but other types of contribution are very welcome!

## Translation
If you would like to translate PandaTube into your language, create a folder with your language code as a name in the [`src/_locales`](src/_locales) directory, paste a copy of the `messages.json` file located in [`src/_locales/en`](src/_locales/en) into it, translate the `message` strings into your language and submit a pull request.

## Donation

<!-- TODO: PandaTube donation URL -->
One way to contribute is by making a donation:

[PandaTube donation page](https://TODO.invalid/pandatube-donation)

## Development

```bash
git clone https://github.com/xBandaku/PandaTube.git
cd PandaTube
node scripts/build.js
```

#### Run on Chromium
1. Open `chrome://extensions`
2. Enable `Developer mode`
3. Select `Load unpacked`
4. Select the `dist/chrome` or `dist/edge` folder

#### Run on Firefox
1. Type in the address bar: `about:debugging#/runtime/this-firefox`
2. Press `Load Temporary Add-on...`
3. Select any file of the `dist/firefox` folder
