(function () {
	const HISTORY_KEY = 'watchProgressHistory';
	const DEFAULT_MIN_MINUTES = 3;
	const DEFAULT_MAX_ENTRIES = 500;
	const END_RATIO = 0.95;
	const SAVE_INTERVAL_MS = 4000;

	function isPlainObject(value) {
		return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
	}

	function getVideoId(loc) {
		try {
			const url = new URL(loc.href || ('https://www.youtube.com' + (loc.pathname || '') + (loc.search || '')));
			if (url.pathname.startsWith('/shorts/')) return '';
			if (url.pathname !== '/watch') return '';
			return url.searchParams.get('v') || '';
		} catch {
			return '';
		}
	}

	function hasTimestampParam(loc) {
		try {
			const url = new URL(loc.href || ('https://www.youtube.com' + (loc.pathname || '') + (loc.search || '')));
			return url.searchParams.has('t') || url.searchParams.has('start') || url.searchParams.has('time_continue');
		} catch {
			return false;
		}
	}

	function minDurationSeconds(settings) {
		const minutes = Number(settings?.resumeWatchProgressMinMinutes);
		if (Number.isFinite(minutes) && minutes >= 0) return minutes * 60;
		return DEFAULT_MIN_MINUTES * 60;
	}

	function maxEntries(settings) {
		const value = Number(settings?.resumeWatchProgressMaxEntries);
		if (Number.isFinite(value) && value >= 1) return Math.floor(value);
		return DEFAULT_MAX_ENTRIES;
	}

	function isNearEnd(time, duration) {
		return duration > 0 && time / duration >= END_RATIO;
	}

	function cloneHistory(history) {
		const next = {};
		if (!isPlainObject(history)) return next;
		for (const [id, entry] of Object.entries(history)) {
			if (!id || !isPlainObject(entry)) continue;
			const time = Number(entry.t);
			const duration = Number(entry.d);
			const updatedAt = Number(entry.u);
			if (!Number.isFinite(time) || time < 0) continue;
			next[id] = {
				t: time,
				d: Number.isFinite(duration) && duration > 0 ? duration : 0,
				u: Number.isFinite(updatedAt) ? updatedAt : 0
			};
		}
		return next;
	}

	function evictOldest(history, limit) {
		const ids = Object.keys(history);
		if (ids.length <= limit) return history;
		ids.sort(function (a, b) {
			return (history[a].u || 0) - (history[b].u || 0);
		});
		const extra = ids.length - limit;
		for (let i = 0; i < extra; i++) delete history[ids[i]];
		return history;
	}

	function upsertPosition(history, videoId, time, duration, now, limit) {
		const next = cloneHistory(history);
		if (!videoId) return next;
		if (!(duration > 0) || isNearEnd(time, duration) || !(time > 0)) {
			delete next[videoId];
			return next;
		}
		next[videoId] = { t: time, d: duration, u: now || Date.now() };
		return evictOldest(next, limit || DEFAULT_MAX_ENTRIES);
	}

	ytTweaks.watchProgressHelpers = {
		HISTORY_KEY,
		DEFAULT_MIN_MINUTES,
		DEFAULT_MAX_ENTRIES,
		END_RATIO,
		getVideoId,
		hasTimestampParam,
		minDurationSeconds,
		maxEntries,
		isNearEnd,
		cloneHistory,
		evictOldest,
		upsertPosition
	};

	ytTweaks.tweaks.push(function (settings) {
		if (!settings.resumeWatchProgress) {
			ytTweaks.watchProgress?.storageChanged();
			delete ytTweaks.watchProgress;
			return;
		}

		const minSeconds = minDurationSeconds(settings);
		const entryLimit = maxEntries(settings);
		let history = cloneHistory(settings[HISTORY_KEY]);
		let currentVideoId = '';
		let restoreState = '';
		let lastSavedAt = 0;
		let applying = false;

		function getPlayer() {
			return document.getElementById('movie_player');
		}

		function getVideo() {
			const player = getPlayer();
			return player?.querySelector?.('video.html5-main-video, video') || document.querySelector('video.html5-main-video, video');
		}

		function isAdShowing() {
			const player = getPlayer();
			return Boolean(player?.classList?.contains('ad-showing') || String(player?.className || '').includes('ad-showing'));
		}

		function saveHistory() {
			document.dispatchEvent(new CustomEvent('yttwSaveSetting', {
				detail: { [HISTORY_KEY]: history }
			}));
		}

		function persist(videoId, time, duration, force) {
			if (!videoId || applying) return;
			const now = Date.now();
			if (!force && now - lastSavedAt < SAVE_INTERVAL_MS) return;

			const previous = history[videoId];
			const next = upsertPosition(history, videoId, time, duration, now, entryLimit);
			const changed = JSON.stringify(previous || null) !== JSON.stringify(next[videoId] || null)
				|| Object.keys(next).length !== Object.keys(history).length;
			history = next;
			if (!changed && !force) return;
			lastSavedAt = now;
			saveHistory();
		}

		function tryRestore() {
			const videoId = getVideoId(location);
			const video = getVideo();
			if (!videoId || !video || isAdShowing()) return;

			if (videoId !== currentVideoId) {
				currentVideoId = videoId;
				restoreState = '';
			}

			const duration = Number(video.duration);
			if (!(duration > 0) || !Number.isFinite(duration)) return;
			if (duration < minSeconds) {
				restoreState = 'skipped';
				return;
			}
			if (hasTimestampParam(location)) {
				restoreState = 'timestamp';
				return;
			}
			if (restoreState === 'restored' || restoreState === 'skipped' || restoreState === 'timestamp') return;

			const session = ytTweaks.watchProgressSession || (ytTweaks.watchProgressSession = { restoredId: '' });
			const entry = history[videoId];
			restoreState = 'restored';
			if (session.restoredId === videoId) return;
			session.restoredId = videoId;
			if (!entry || !(entry.t > 0) || isNearEnd(entry.t, duration)) return;
			if (Math.abs((video.currentTime || 0) - entry.t) < 1.25) return;

			applying = true;
			try {
				const player = getPlayer();
				if (typeof player?.seekTo === 'function') player.seekTo(entry.t, true);
				else video.currentTime = entry.t;
			} catch {
				try { video.currentTime = entry.t; } catch { }
			} finally {
				applying = false;
			}
		}

		function onTimeUpdate(e) {
			const video = getVideo();
			if (!video || (e?.target && e.target !== video)) return;
			if (isAdShowing()) return;
			tryRestore();
			if (restoreState !== 'restored' && restoreState !== 'timestamp') return;
			persist(getVideoId(location), video.currentTime, video.duration, false);
		}

		function onPauseOrEnded(e) {
			const video = getVideo();
			if (!video || (e?.target && e.target !== video)) return;
			if (isAdShowing()) return;
			if (restoreState !== 'restored' && restoreState !== 'timestamp' && restoreState !== 'skipped') tryRestore();
			if (restoreState === 'skipped') return;
			persist(getVideoId(location), video.currentTime, video.duration, true);
		}

		function onNavigate() {
			currentVideoId = '';
			restoreState = '';
			if (ytTweaks.watchProgressSession) ytTweaks.watchProgressSession.restoredId = '';
			tryRestore();
		}

		document.addEventListener('loadedmetadata', tryRestore, true);
		document.addEventListener('durationchange', tryRestore, true);
		document.addEventListener('yt-player-updated', tryRestore);
		document.addEventListener('yt-navigate-finish', onNavigate);
		document.addEventListener('timeupdate', onTimeUpdate, true);
		document.addEventListener('pause', onPauseOrEnded, true);
		document.addEventListener('ended', onPauseOrEnded, true);

		ytTweaks.watchProgress = {
			get history() { return history; },
			tryRestore,
			persist,
			storageChanged() {
				document.removeEventListener('loadedmetadata', tryRestore, true);
				document.removeEventListener('durationchange', tryRestore, true);
				document.removeEventListener('yt-player-updated', tryRestore);
				document.removeEventListener('yt-navigate-finish', onNavigate);
				document.removeEventListener('timeupdate', onTimeUpdate, true);
				document.removeEventListener('pause', onPauseOrEnded, true);
				document.removeEventListener('ended', onPauseOrEnded, true);
			}
		};

		tryRestore();
	});
})();
