import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogFromHtml } from '../src/options/polish/settings-backup.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function loadExtensionCatalog() {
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

export { root };
