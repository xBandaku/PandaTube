export function applyStorageChangesToOptionControls(root, changes, restoreControl) {
    if (!root?.getElementById || !changes || typeof restoreControl !== 'function') return;

    for (const [key, change] of Object.entries(changes)) {
        if (!change || !Object.prototype.hasOwnProperty.call(change, 'newValue')) continue;
        restoreControl(root.getElementById(key), change.newValue);
    }
}

export function listenForOptionStorageChanges(api, root, restoreControl) {
    api?.storage?.onChanged?.addListener(function (changes, area) {
        if (area && area !== 'local') return;
        applyStorageChangesToOptionControls(root, changes, restoreControl);
    });
}
