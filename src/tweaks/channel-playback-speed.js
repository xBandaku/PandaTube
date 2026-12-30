ytTweaks.tweaks.push(function (settings) {
	if (!settings.rememberChannelSpeed) {
		ytTweaks.rememberChannelSpeed?.storageChanged();
		delete ytTweaks.rememberChannelSpeed;
		return;
	}

	const defaultSpeed = getDefaultSpeed(settings);
	let speeds = Object.assign({}, settings.perChannelSpeeds || {});
	let applying = false;
	let appliedSpeed = null;
	let currentChannel = '';

	function getDefaultSpeed(settings) {
		const remembered = +settings.rememberChannelSpeedDefault;
		if (remembered > 0) return remembered;
		if (settings.videoSpeed) return settings.vsSpeed ?? 1.5;
		return 1;
	}

	function getChannel() {
		const artist = navigator.mediaSession?.metadata?.artist?.trim();
		if (artist) return artist;

		const link = document.querySelector('ytd-watch-metadata ytd-channel-name a, #owner #channel-name a, ytd-channel-name a');
		return link?.textContent?.trim() || '';
	}

	function getPlayer() {
		return document.getElementById('movie_player');
	}

	function isWatchPage() {
		return location.pathname === '/watch';
	}

	function applySpeed() {
		if (!isWatchPage()) return;

		const player = getPlayer();
		const video = player?.querySelector?.('video') || player?.querySelector('video');
		if (!player || !video) return;
		if (player.classList?.contains('ad-showing') || String(player.className || '').includes('ad-showing')) return;

		currentChannel = getChannel();
		const speed = (currentChannel && speeds[currentChannel]) || defaultSpeed;

		applying = true;
		appliedSpeed = speed;
		try {
			player.setPlaybackRate?.(speed);
			video.playbackRate = speed;
		} finally {
			queueMicrotask(() => { applying = false; });
		}
	}

	function rememberSpeed(e) {
		if (applying || !isWatchPage()) return;

		const player = getPlayer();
		const video = player?.querySelector?.('video') || player?.querySelector('video');
		if (!player || !video) return;
		if (e?.target && e.target !== video && e.target !== player) return;
		if (player.classList?.contains('ad-showing') || String(player.className || '').includes('ad-showing')) return;

		const channel = getChannel() || currentChannel;
		if (!channel) return;

		const speed = player.getPlaybackRate?.() ?? video.playbackRate;
		if (!(speed > 0) || speeds[channel] === speed) return;
		if (appliedSpeed != null && Math.abs(speed - appliedSpeed) < 1e-6) return;

		speeds[channel] = speed;
		appliedSpeed = speed;
		currentChannel = channel;
		document.dispatchEvent(new CustomEvent('yttwSaveSetting', {
			detail: { perChannelSpeeds: speeds }
		}));
	}

	document.addEventListener('loadstart', applySpeed, true);
	document.addEventListener('yt-navigate-finish', applySpeed);
	document.addEventListener('ratechange', rememberSpeed, true);

	ytTweaks.rememberChannelSpeed = {
		get speeds() { return speeds; },
		get defaultSpeed() { return defaultSpeed; },
		applySpeed,
		rememberSpeed,
		storageChanged() {
			document.removeEventListener('loadstart', applySpeed, true);
			document.removeEventListener('yt-navigate-finish', applySpeed);
			document.removeEventListener('ratechange', rememberSpeed, true);
		}
	};

	applySpeed();
});

ytTweaks.channelPlaybackSpeedHelpers = {
	resolveSpeed(channel, speeds, defaultSpeed) {
		return (channel && speeds?.[channel]) || defaultSpeed;
	}
};
