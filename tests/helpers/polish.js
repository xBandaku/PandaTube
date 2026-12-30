const { readdir, readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { catalogFromHtml } = require('../../src/options/polish/settings-backup.js');

const root = join(__dirname, '../..');

async function loadExtensionCatalog() {
    const tabsDir = join(root, 'src/options/tabs');
    const files = await readdir(tabsDir);
    const catalog = catalogFromHtml('');

    for (const file of files) {
        if (!file.endsWith('.html')) continue;
        Object.assign(catalog, catalogFromHtml(await readFile(join(tabsDir, file), 'utf8')));
    }

    catalog.customCss = 'string';
    catalog.customJs = 'string';
    return catalog;
}

module.exports = { loadExtensionCatalog, root };
