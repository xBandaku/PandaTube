const core = globalThis.pandaTubeShortcuts;

function disabledLabel() {
    return chrome.i18n.getMessage('off') || 'Off';
}

function capturePlaceholder() {
    return chrome.i18n.getMessage('shortcut_capture_placeholder') || 'Press a key';
}

function conflictMessage(conflict) {
    if (!conflict) return '';
    if (conflict.type === 'youtube') {
        return chrome.i18n.getMessage('shortcut_conflict_youtube') || 'This key is already used by YouTube.';
    }
    return chrome.i18n.getMessage('shortcut_conflict_pandatube') || 'This key is already used by another PandaTube shortcut.';
}

function rawBinding(input) {
    if (!input) return '';
    if (input.dataset.binding !== undefined) return input.dataset.binding;
    return input.getAttribute('value') || '';
}

function renderInput(input) {
    const binding = rawBinding(input);
    input.dataset.binding = binding;
    input.value = binding ? core.formatBinding(binding) : disabledLabel();
}

function showConflict(id, conflict) {
    const el = document.querySelector(`.shortcutConflict[data-for="${id}"]`);
    if (!el) return;
    if (!conflict) {
        el.textContent = '';
        el.classList.add('hidden');
        return;
    }
    el.textContent = conflictMessage(conflict);
    el.classList.remove('hidden');
}

function extrasFromDocument(ignoreId) {
    const extras = [];
    for (const button of document.querySelectorAll('[is="set-hotkey"]')) {
        if (button.value) extras.push({ id: button.id, binding: button.value });
    }
    for (const button of document.querySelectorAll('[listType^="hotkey"]')) {
        if (!button.value || typeof button.value !== 'object') continue;
        for (const binding of Object.keys(button.value)) {
            extras.push({ id: button.id, binding: binding });
        }
    }
    for (const input of document.querySelectorAll('.shortcutCapture')) {
        if (input.id === ignoreId) continue;
        const binding = rawBinding(input);
        if (binding) extras.push({ id: input.id, binding: binding });
    }
    return extras;
}

async function detectConflict(binding, ignoreId) {
    const settings = await chrome.storage.local.get();
    return core.findConflict(binding, {
        ignoreId: ignoreId,
        settings: settings,
        extras: extrasFromDocument(ignoreId)
    });
}

async function saveBinding(input, binding) {
    input.dataset.binding = binding;
    renderInput(input);
    await chrome.storage.local.set({ [input.id]: binding });
}

function isModifierOnly(binding) {
    const parts = core.parseBinding(binding);
    return parts.length > 0 && parts.every(function (part) {
        return /^(Shift|Control|Alt|Meta)/.test(part);
    });
}

export async function initShortcutsPack() {
    if (!core) return;

    for (const input of document.querySelectorAll('.shortcutCapture')) {
        if (input.dataset.binding === undefined) {
            const storedOrDefault = input.value || core.DEFAULT_SHORTCUTS[input.id] || '';
            input.dataset.binding = storedOrDefault;
        }
        renderInput(input);

        input.addEventListener('focus', function () {
            input.value = capturePlaceholder();
        });

        const pressed = [];

        input.addEventListener('blur', function () {
            pressed.length = 0;
            renderInput(input);
        });

        input.addEventListener('keyup', function (event) {
            const index = pressed.indexOf(event.code);
            if (index >= 0) pressed.splice(index, 1);
        });

        input.addEventListener('keydown', async function (event) {
            event.preventDefault();
            event.stopPropagation();
            if (event.repeat) return;

            if (event.code === 'Escape') {
                pressed.length = 0;
                renderInput(input);
                input.blur();
                return;
            }

            if (event.code === 'Backspace' || event.code === 'Delete') {
                pressed.length = 0;
                showConflict(input.id, null);
                await saveBinding(input, '');
                input.blur();
                return;
            }

            if (!pressed.includes(event.code)) pressed.push(event.code);
            const binding = pressed.join('+');
            if (!binding || isModifierOnly(binding)) {
                input.value = core.formatBinding(binding) || capturePlaceholder();
                return;
            }

            const conflict = await detectConflict(binding, input.id);
            if (conflict) {
                showConflict(input.id, conflict);
                input.value = core.formatBinding(binding);
                return;
            }

            pressed.length = 0;
            showConflict(input.id, null);
            await saveBinding(input, binding);
            input.blur();
        });
    }

    document.addEventListener('click', async function (event) {
        const disable = event.target.closest?.('.shortcutDisable');
        if (disable) {
            event.preventDefault();
            const input = document.getElementById(disable.dataset.shortcut);
            if (!input) return;
            showConflict(input.id, null);
            await saveBinding(input, '');
            return;
        }

        if (event.target.closest?.('#resetKeyboardShortcuts')) {
            event.preventDefault();
            const next = {};
            for (const id of core.SHORTCUT_IDS) {
                next[id] = core.DEFAULT_SHORTCUTS[id];
                const input = document.getElementById(id);
                if (input) {
                    input.dataset.binding = next[id];
                    renderInput(input);
                    showConflict(id, null);
                }
            }
            await chrome.storage.local.set(next);
        }
    });
}

export function isShortcutCaptureInput(target) {
    return !!target?.classList?.contains('shortcutCapture');
}

export function shortcutBindingValue(target) {
    return rawBinding(target);
}
