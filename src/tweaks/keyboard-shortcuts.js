(function () {
    const core = (typeof pandaTubeShortcuts !== 'undefined' && pandaTubeShortcuts)
        || (typeof globalThis !== 'undefined' && globalThis.pandaTubeShortcuts)
        || null;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = core;
    }

    if (typeof ytTweaks === 'undefined' || !core) return;

    function getPlayer() {
        return document.getElementById('movie_player') || document.querySelector('.html5-video-player');
    }

    function getVideo() {
        const player = getPlayer();
        return player?.querySelector?.('video.html5-main-video') || player?.querySelector?.('video') || document.querySelector('video');
    }

    function setSpeed(nextRate) {
        const player = getPlayer();
        const video = getVideo();
        if (!video) return false;
        const rate = Math.round(nextRate * 100) / 100;
        if (!(rate > 0)) return false;
        player?.setPlaybackRate?.(rate);
        video.playbackRate = rate;
        return true;
    }

    function changeSpeed(delta) {
        const video = getVideo();
        if (!video) return false;
        return setSpeed((video.playbackRate || 1) + delta);
    }

    function resetSpeed() {
        return setSpeed(1);
    }

    function isTheaterEnabled() {
        return !!(
            document.querySelector('ytd-watch-flexy[theater]')
            || document.querySelector('#movie_player.ytp-big-mode')
        );
    }

    function toggleTheater() {
        const sizeButton = document.querySelector('.ytp-size-button');
        if (sizeButton) {
            sizeButton.click();
            return true;
        }

        const next = !isTheaterEnabled();
        const flexy = document.querySelector('ytd-watch-flexy');
        flexy?.dispatch?.({ type: 'SET_IS_THEATER_MODE', payload: { isTheaterMode: next } });
        document.dispatchEvent(new CustomEvent('yt-set-theater-mode-enabled', {
            detail: { enabled: next }
        }));
        return true;
    }

    function skipSponsorBlockSegment(settings) {
        if (!settings.sponsorBlock) return false;
        return !!ytTweaks.sponsorBlock?.skipCurrentSegment?.();
    }

    function toggleVolumeLeveling(settings) {
        const previous = !!settings.volumeLeveling;
        const next = !previous;
        const nextSettings = Object.assign({}, settings, { volumeLeveling: next });
        document.dispatchEvent(new CustomEvent('yttwSaveSetting', {
            detail: { volumeLeveling: next }
        }));
        // yttwSaveSetting suppresses chrome.storage.onChanged, so re-run tweaks here.
        document.dispatchEvent(new CustomEvent('yttwStorageChanged', {
            detail: {
                changes: { volumeLeveling: { oldValue: previous, newValue: next } },
                settings: nextSettings
            }
        }));
        return next;
    }

    function wrapAction(action) {
        return function () {
            if (core.isTypingTarget(document.activeElement)) return;
            action();
        };
    }

    ytTweaks.keyboardShortcutHelpers = {
        changeSpeed: changeSpeed,
        resetSpeed: resetSpeed,
        toggleTheater: toggleTheater,
        skipSponsorBlockSegment: skipSponsorBlockSegment,
        toggleVolumeLeveling: toggleVolumeLeveling
    };

    ytTweaks.tweaks.push(function (settings) {
        if (!settings.enableKeyboardShortcuts) {
            ytTweaks.keyboardShortcuts?.storageChanged();
            delete ytTweaks.keyboardShortcuts;
            return;
        }

        const bindings = core.resolveAllShortcuts(settings);
        const hotkeys = ytTweaks.getHotkeys();
        const registered = [];

        function register(binding, action) {
            if (!binding) return;
            if (typeof hotkeys[binding] === 'function') return;
            hotkeys[binding] = wrapAction(action);
            registered.push(binding);
        }

        register(bindings.shortcutSpeedUp, function () { changeSpeed(core.SPEED_STEP); });
        register(bindings.shortcutSpeedDown, function () { changeSpeed(-core.SPEED_STEP); });
        register(bindings.shortcutSpeedReset, function () { resetSpeed(); });
        register(bindings.shortcutToggleTheater, function () { toggleTheater(); });
        register(bindings.shortcutSkipSponsorBlock, function () { skipSponsorBlockSegment(settings); });
        register(bindings.shortcutToggleVolumeLeveling, function () { toggleVolumeLeveling(settings); });

        ytTweaks.keyboardShortcuts = {
            bindings: bindings,
            registered: registered,
            storageChanged() {
                for (const binding of registered) {
                    if (ytTweaks.hotkeys && ytTweaks.hotkeys[binding]) delete ytTweaks.hotkeys[binding];
                }
            }
        };
    });
})();
