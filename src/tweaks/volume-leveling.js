ytTweaks.volumeLevelingHelpers = {
	targetDb: -14,
	computeGain(loudnessDb, targetDb = this.targetDb) {
		const loudness = +loudnessDb;
		if (!Number.isFinite(loudness)) return 1;
		const gain = 10 ** ((targetDb - loudness) / 20);
		return Math.min(4, Math.max(0.1, gain));
	},
	readLoudness(player) {
		const response = player?.getPlayerResponse?.() || player?.getPlayerResponse?.call?.(player);
		const audioConfig = response?.playerConfig?.audioConfig || {};
		const loudness = audioConfig.perceptualLoudnessDb
			?? audioConfig.trackAbsoluteLoudnessLkfs
			?? audioConfig.loudnessDb;
		return Number.isFinite(+loudness) ? +loudness : null;
	}
};

ytTweaks.tweaks.push(function (settings) {
	if (!settings.volumeLeveling) {
		ytTweaks.volumeLeveling?.storageChanged();
		delete ytTweaks.volumeLeveling;
		return;
	}

	const helpers = ytTweaks.volumeLevelingHelpers;
	let lastGain = 1;

	function getPlayer() {
		return document.getElementById('movie_player');
	}

	function getVideo(player) {
		return player?.querySelector?.('video.html5-main-video') || player?.querySelector?.('video') || player?.querySelector('video');
	}

	function ensureAudioGraph(video) {
		const AudioCtx = window.AudioContext || window.webkitAudioContext;
		if (!AudioCtx) return null;

		if (!video.audioCtx) {
			video.audioCtx = new AudioCtx();
			video.mediaSource = video.audioCtx.createMediaElementSource(video);
			video.mediaSource.connect(video.audioCtx.destination);
		}

		if (!video.levelingGainNode) {
			video.levelingGainNode = video.audioCtx.createGain();
			try { video.mediaSource.disconnect(); } catch { }
			video.mediaSource.connect(video.levelingGainNode);

			if (video.boosterGainNode) video.levelingGainNode.connect(video.boosterGainNode);
			else video.levelingGainNode.connect(video.audioCtx.destination);
		}

		if (video.audioCtx.state === 'suspended') video.audioCtx.resume?.();
		return video.levelingGainNode;
	}

	function applyLeveling() {
		if (location.pathname !== '/watch') return 1;

		const player = getPlayer();
		const video = getVideo(player);
		if (!player || !video) return lastGain;
		if (player.classList?.contains('ad-showing') || String(player.className || '').includes('ad-showing')) return lastGain;

		const loudness = helpers.readLoudness(player);
		lastGain = helpers.computeGain(loudness);

		const gainNode = ensureAudioGraph(video);
		if (gainNode) gainNode.gain.value = lastGain;

		return lastGain;
	}

	document.addEventListener('loadstart', applyLeveling, true);
	document.addEventListener('playing', applyLeveling, true);
	document.addEventListener('yt-navigate-finish', applyLeveling);

	ytTweaks.volumeLeveling = {
		get lastGain() { return lastGain; },
		applyLeveling,
		storageChanged() {
			document.removeEventListener('loadstart', applyLeveling, true);
			document.removeEventListener('playing', applyLeveling, true);
			document.removeEventListener('yt-navigate-finish', applyLeveling);

			for (const video of document.querySelectorAll('video')) {
				if (video.levelingGainNode) video.levelingGainNode.gain.value = 1;
			}
		}
	};

	applyLeveling();
});
