ytTweaks.volumeLevelingHelpers = {
	targetDb: -14,
	computeGain(loudnessDb, targetDb = this.targetDb) {
		if (loudnessDb == null || loudnessDb === '') return 1;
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

ytTweaks.connectPlaybackAudioGraph = function (video) {
	if (!video?.mediaSource || !video.audioCtx) return;

	try { video.mediaSource.disconnect(); } catch { }
	if (video.levelingGainNode) {
		try { video.levelingGainNode.disconnect(); } catch { }
	}
	if (video.boosterGainNode) {
		try { video.boosterGainNode.disconnect(); } catch { }
	}

	let node = video.mediaSource;
	if (video.levelingGainNode) {
		node.connect(video.levelingGainNode);
		node = video.levelingGainNode;
	}
	if (video.boosterGainNode) {
		node.connect(video.boosterGainNode);
		node = video.boosterGainNode;
	}
	node.connect(video.audioCtx.destination);
};

ytTweaks.tweaks.push(function (settings) {
	const perChannel = !!settings.perChannelPlayback;
	if (!settings.volumeLeveling && !perChannel) {
		ytTweaks.volumeLeveling?.storageChanged();
		delete ytTweaks.volumeLeveling;
		return;
	}

	const helpers = ytTweaks.volumeLevelingHelpers;
	const channelHelpers = ytTweaks.perChannelPlaybackHelpers;
	let lastGain = 1;

	function getPlayer() {
		return document.getElementById('movie_player');
	}

	function getVideo(player) {
		return player?.querySelector?.('video.html5-main-video') || player?.querySelector?.('video') || player?.querySelector('video');
	}

	function resolveLeveling() {
		if (channelHelpers && perChannel) {
			return channelHelpers.resolveLeveling(settings, channelHelpers.getChannel());
		}

		const target = Number.isFinite(+settings.volumeLevelingTarget) ? +settings.volumeLevelingTarget : helpers.targetDb;
		return { enabled: !!settings.volumeLeveling, target };
	}

	function ensureAudioGraph(video) {
		const AudioCtx = window.AudioContext || window.webkitAudioContext;
		if (!AudioCtx) return null;

		if (!video.audioCtx) {
			video.audioCtx = new AudioCtx();
			video.mediaSource = video.audioCtx.createMediaElementSource(video);
		}

		if (!video.levelingGainNode) {
			video.levelingGainNode = video.audioCtx.createGain();
			ytTweaks.connectPlaybackAudioGraph(video);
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

		const resolved = resolveLeveling();
		if (!resolved.enabled) {
			lastGain = 1;
			if (video.levelingGainNode) video.levelingGainNode.gain.value = 1;
			return lastGain;
		}

		const loudness = helpers.readLoudness(player);
		lastGain = helpers.computeGain(loudness, resolved.target);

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
