import {
    catalogFromDocument,
    catalogFromHtml,
    mergeImportedSettings,
    omitWatchProgressHistory,
    parseBackup,
    previewBackup,
    serializeBackup
} from './settings-backup.js';
import { applyUiTheme, DEFAULT_ACCENT_COLOR, THEME_STORAGE_KEYS } from './ui-theme.js';

const FILE_BACKUP_KEY = 'enableSettingsFileBackup';
const PREVIEW_KEY = 'enableImportPreview';

let pendingImport = null;
let catalogCache = null;

export async function initPolishPack() {
    applyUiTheme(document.documentElement, {});
    await ensureCatalog();
    const settings = await chrome.storage.local.get();
    applyUiTheme(document.documentElement, settings);
    restorePolishDefaults(settings);
    bindPolishUi();
}

export async function handleExportClick(button) {
    const settings = omitWatchProgressHistory(await chrome.storage.local.get());
    const fileBackupEnabled = settings[FILE_BACKUP_KEY] !== false;
    const payload = fileBackupEnabled ? serializeBackup(settings) : JSON.stringify(settings);

    if (fileBackupEnabled) downloadBackup(payload);

    try {
        await navigator.clipboard.writeText(payload);
    } catch {
        // Clipboard can fail in some popup contexts; the file download still succeeds.
    }

    showExportFeedback(button, fileBackupEnabled);
}

export async function handleImportText(input) {
    const trimmed = input.value.trim();
    if (!trimmed) {
        hidePreview();
        return;
    }
    if (!(trimmed.startsWith('{') && trimmed.endsWith('}'))) {
        pendingImport = null;
        hidePreview();
        return;
    }

    const settings = await chrome.storage.local.get();
    await beginImport(input.value, settings, input);
}

export async function handleImportFile(input) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
        showImportError(chrome.i18n.getMessage('import_settings_too_large'));
        return;
    }

    const text = await file.text();
    const settings = await chrome.storage.local.get();
    await beginImport(text, settings);
}

async function beginImport(text, currentSettings, sourceInput) {
    const catalog = await ensureCatalog();
    const parsed = parseBackup(text, catalog);

    if (!parsed.ok) {
        pendingImport = null;
        hidePreview();
        showImportError(errorMessage(parsed.error));
        if (sourceInput) sourceInput.setCustomValidity?.(errorMessage(parsed.error));
        return;
    }

    if (sourceInput) sourceInput.setCustomValidity?.('');

    const previewEnabled = currentSettings[PREVIEW_KEY] !== false;
    const preview = previewBackup(parsed, currentSettings);

    if (!previewEnabled) {
        await applyImport(preview.settings);
        return;
    }

    pendingImport = preview;
    renderPreview(preview);
}

async function applyImport(importedSettings) {
    const current = await chrome.storage.local.get();
    const next = mergeImportedSettings(current, importedSettings);
    await chrome.storage.local.set(next);
    location.reload();
}

function bindPolishUi() {
    document.addEventListener('change', async function (e) {
        if (e.target.matches('.importFile')) {
            const settings = await chrome.storage.local.get();
            if (settings[FILE_BACKUP_KEY] === false) return;
            handleImportFile(e.target);
        }
    });

    document.addEventListener('click', async function (e) {
        if (e.target.closest('#confirmImport')) {
            e.preventDefault();
            if (pendingImport?.ok) await applyImport(pendingImport.settings);
        } else if (e.target.closest('#cancelImport')) {
            e.preventDefault();
            pendingImport = null;
            hidePreview();
        }
    });

    document.addEventListener('input', function (e) {
        if (e.target.id === THEME_STORAGE_KEYS.enabled || e.target.id === THEME_STORAGE_KEYS.accent) {
            applyUiTheme(document.documentElement, currentThemeControls());
        }
    });
}

function currentThemeControls() {
    const themeToggle = document.getElementById(THEME_STORAGE_KEYS.enabled);
    const accent = document.getElementById(THEME_STORAGE_KEYS.accent);
    return {
        [THEME_STORAGE_KEYS.enabled]: themeToggle ? themeToggle.checked : true,
        [THEME_STORAGE_KEYS.accent]: accent?.value
    };
}

function restorePolishDefaults(settings) {
    const themeToggle = document.getElementById(THEME_STORAGE_KEYS.enabled);
    if (themeToggle && !(THEME_STORAGE_KEYS.enabled in settings)) themeToggle.checked = true;

    const fileToggle = document.getElementById(FILE_BACKUP_KEY);
    if (fileToggle && !(FILE_BACKUP_KEY in settings)) fileToggle.checked = true;

    const previewToggle = document.getElementById(PREVIEW_KEY);
    if (previewToggle && !(PREVIEW_KEY in settings)) previewToggle.checked = true;

    const accent = document.getElementById(THEME_STORAGE_KEYS.accent);
    if (accent && !(THEME_STORAGE_KEYS.accent in settings)) accent.value = DEFAULT_ACCENT_COLOR;

    toggleFileImportControls(settings[FILE_BACKUP_KEY] !== false);
    const fileBackupToggle = document.getElementById(FILE_BACKUP_KEY);
    fileBackupToggle?.addEventListener('input', function () {
        toggleFileImportControls(fileBackupToggle.checked);
        pendingImport = null;
        hidePreview();
    });
}

function toggleFileImportControls(enabled) {
    for (const el of document.querySelectorAll('.fileBackupOnly')) {
        el.classList.toggle('hidden', !enabled);
    }
}

async function ensureCatalog() {
    if (catalogCache) return catalogCache;

    const live = catalogFromDocument(document);
    const tabFiles = [
        'video-grid.html', 'homepage.html', 'subscriptions-page.html', 'channel-page.html',
        'player.html', 'watch-page.html', 'search-page.html', 'header-bar.html',
        'left-sidebar.html', 'cleanup.html', 'themes.html', 'other.html', 'community.html',
        'custom-code.html', 'user-settings.html', 'polish.html'
    ];

    const htmlCatalog = {};
    await Promise.all(tabFiles.map(async function (file) {
        try {
            const response = await fetch(chrome.runtime.getURL('options/tabs/' + file));
            Object.assign(htmlCatalog, catalogFromHtml(await response.text()));
        } catch {
            // Tab may be absent in a partial page such as the custom CSS editor.
        }
    }));

    catalogCache = { ...htmlCatalog, ...live };
    return catalogCache;
}

function downloadBackup(payload) {
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `pandatube-settings-${stamp}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showExportFeedback(button, fileBackupEnabled) {
    if (!button?.previousElementSibling) return;
    button.ogTextContent = button.ogTextContent || button.previousElementSibling.textContent;
    button.previousElementSibling.textContent = chrome.i18n.getMessage(
        fileBackupEnabled ? 'export_settings_file_feedback' : 'export_settings_feedback'
    );
    setTimeout(function () {
        button.previousElementSibling.textContent = button.ogTextContent;
    }, 3000);
}

function renderPreview(preview) {
    const panel = document.getElementById('importPreview');
    if (!panel) {
        applyImport(preview.settings);
        return;
    }

    panel.hidden = false;
    panel.replaceChildren();

    const heading = document.createElement('h4');
    heading.textContent = chrome.i18n.getMessage('import_preview_title');
    panel.appendChild(heading);

    const summary = document.createElement('p');
    summary.textContent = chrome.i18n.getMessage('import_preview_summary', [
        String(preview.appliedCount),
        String(preview.changeCount),
        String(preview.ignoredKeys.length)
    ]);
    panel.appendChild(summary);

    if (preview.meta?.legacy) {
        const legacy = document.createElement('p');
        legacy.classList.add('subLabel');
        legacy.textContent = chrome.i18n.getMessage('import_preview_legacy');
        panel.appendChild(legacy);
    }

    if (preview.changes.length) {
        const list = document.createElement('ul');
        for (const change of preview.changes.slice(0, 40)) {
            const item = document.createElement('li');
            item.textContent = change.key;
            list.appendChild(item);
        }
        panel.appendChild(list);
    }

    if (preview.ignoredKeys.length) {
        const ignored = document.createElement('p');
        ignored.classList.add('subLabel');
        ignored.textContent = chrome.i18n.getMessage('import_preview_ignored', [
            preview.ignoredKeys.slice(0, 12).join(', ')
        ]);
        panel.appendChild(ignored);
    }

    const actions = document.createElement('div');
    actions.classList.add('previewActions');

    const cancel = document.createElement('button');
    cancel.id = 'cancelImport';
    cancel.type = 'button';
    cancel.textContent = chrome.i18n.getMessage('import_preview_cancel');

    const confirm = document.createElement('button');
    confirm.id = 'confirmImport';
    confirm.type = 'button';
    confirm.textContent = chrome.i18n.getMessage('import_preview_confirm');

    actions.append(cancel, confirm);
    panel.appendChild(actions);
    panel.scrollIntoView({ block: 'nearest' });
}

function hidePreview() {
    const panel = document.getElementById('importPreview');
    if (!panel) return;
    panel.hidden = true;
    panel.replaceChildren();
}

function showImportError(message) {
    const panel = document.getElementById('importPreview');
    if (!panel) {
        alert(message);
        return;
    }

    panel.hidden = false;
    panel.replaceChildren();
    const error = document.createElement('p');
    error.classList.add('previewError');
    error.textContent = message;
    panel.appendChild(error);
}

function errorMessage(code) {
    if (code === 'unknown_type') return chrome.i18n.getMessage('import_settings_unknown_type');
    if (code === 'too_large') return chrome.i18n.getMessage('import_settings_too_large');
    return chrome.i18n.getMessage('import_settings_invalid');
}
