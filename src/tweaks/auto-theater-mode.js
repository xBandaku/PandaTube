ytTweaks.autoTheaterModeHelpers = {
	isFullscreen() {
		return !!(
			document.fullscreenElement
			|| document.webkitFullscreenElement
			|| document.mozFullScreenElement
			|| document.getElementById('movie_player')?.classList?.contains('ytp-fullscreen')
			|| document.querySelector('ytd-watch-flexy[fullscreen]')
		);
	},
	shouldSkipTheater(settings) {
		// Auto fullscreen wins when both options are enabled.
		if (settings?.autoFullscreen) return true;
		if (this.isFullscreen()) return true;
		return false;
	}
};

ytTweaks.tweaks.push(function (settings) {
	if (!settings.autoTheaterMode) {
		ytTweaks.autoTheaterMode?.storageChanged();
		delete ytTweaks.autoTheaterMode;
		return;
	}

	const helpers = ytTweaks.autoTheaterModeHelpers;
	let appliedFor = '';

	function getVideoId() {
		return location.pathname === '/watch' ? new URLSearchParams(location.search).get('v') : null;
	}

	function enableTheater() {
		const videoId = getVideoId();
		if (!videoId) return false;
		if (helpers.shouldSkipTheater(settings)) return false;
		if (appliedFor === videoId && document.querySelector('ytd-watch-flexy[theater]')) return true;

		const flexy = document.querySelector('ytd-watch-flexy');
		flexy?.dispatch?.({ type: 'SET_IS_THEATER_MODE', payload: { isTheaterMode: true } });
		document.dispatchEvent(new CustomEvent('yt-set-theater-mode-enabled', {
			detail: { enabled: true }
		}));

		appliedFor = videoId;
		return true;
	}

	function handleFullscreenChange() {
		if (helpers.isFullscreen()) appliedFor = getVideoId() || appliedFor;
	}

	document.addEventListener('yt-navigate-finish', enableTheater);
	document.addEventListener('yt-player-updated', enableTheater);
	document.addEventListener('fullscreenchange', handleFullscreenChange);
	document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

	ytTweaks.autoTheaterMode = {
		enableTheater,
		storageChanged() {
			document.removeEventListener('yt-navigate-finish', enableTheater);
			document.removeEventListener('yt-player-updated', enableTheater);
			document.removeEventListener('fullscreenchange', handleFullscreenChange);
			document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
		}
	};

	enableTheater();
});
