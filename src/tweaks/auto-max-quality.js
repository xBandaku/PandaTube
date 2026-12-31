ytTweaks.autoMaxQualityHelpers = {
	ranks: {
		tiny: 0,
		small: 1,
		medium: 2,
		large: 3,
		hd720: 4,
		hd1080: 5,
		hd1440: 6,
		hd2160: 7,
		highres: 8
	},
	pickMaxQuality(available, cap) {
		if (!available?.length) return null;

		const ranks = this.ranks;
		const capRank = cap && ranks[cap] != null ? ranks[cap] : Infinity;
		let best = null;
		let bestRank = -1;

		for (const quality of available) {
			const rank = ranks[quality];
			if (rank == null || rank > capRank || rank <= bestRank) continue;
			best = quality;
			bestRank = rank;
		}

		return best;
	}
};

ytTweaks.tweaks.push(function (settings) {
	const perChannel = !!settings.perChannelPlayback;
	if (!settings.autoMaxQuality && !perChannel) {
		ytTweaks.autoMaxQuality?.storageChanged();
		delete ytTweaks.autoMaxQuality;
		return;
	}

	// A specific default quality already chosen by the existing tweak wins.
	if (settings.videoQuality) {
		ytTweaks.autoMaxQuality?.storageChanged();
		delete ytTweaks.autoMaxQuality;
		return;
	}

	const helpers = ytTweaks.perChannelPlaybackHelpers;
	let tries = 0;
	let timer;

	function getPlayer() {
		return document.getElementById('movie_player');
	}

	function currentCap() {
		if (!helpers || !perChannel) return settings.autoMaxQualityCap || '';
		const resolved = helpers.resolveQuality(settings, helpers.getChannel());
		if (resolved.channelQuality) return null;
		if (!settings.autoMaxQuality && !resolved.channelCap) return null;
		return resolved.cap;
	}

	function applyQuality() {
		if (location.pathname !== '/watch') return false;

		const player = getPlayer();
		if (!player?.getAvailableQualityLevels || !player.setPlaybackQualityRange) return false;
		if (player.classList?.contains('ad-showing') || String(player.className || '').includes('ad-showing')) return false;

		const cap = currentCap();
		if (cap == null) return true;

		const available = player.getAvailableQualityLevels() || [];
		const quality = ytTweaks.autoMaxQualityHelpers.pickMaxQuality(available, cap);
		if (!quality) return false;

		player.setPlaybackQualityRange(quality);
		return true;
	}

	function scheduleApply() {
		tries = 0;
		clearTimeout(timer);
		retry();
	}

	function retry() {
		if (applyQuality() || tries >= 8) return;
		tries++;
		timer = setTimeout(retry, 250);
	}

	document.addEventListener('loadstart', scheduleApply, true);
	document.addEventListener('yt-navigate-finish', scheduleApply);
	document.addEventListener('playing', scheduleApply, true);

	ytTweaks.autoMaxQuality = {
		get cap() { return currentCap() ?? (settings.autoMaxQualityCap || ''); },
		applyQuality,
		storageChanged() {
			clearTimeout(timer);
			document.removeEventListener('loadstart', scheduleApply, true);
			document.removeEventListener('yt-navigate-finish', scheduleApply);
			document.removeEventListener('playing', scheduleApply, true);
		}
	};

	scheduleApply();
});
