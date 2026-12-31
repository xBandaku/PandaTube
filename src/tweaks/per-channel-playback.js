ytTweaks.perChannelPlaybackHelpers = {
	qualities: ['highres', 'hd2160', 'hd1440', 'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny'],
	qualityRanks: {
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
	defaultTargetDb: -14,

	pickAvailableQuality(available, preferred, fallback) {
		if (!preferred) return null;
		if (!available?.length) return preferred;
		if (available.includes(preferred)) return preferred;

		const ranks = this.qualityRanks;
		const known = available.filter(item => ranks[item] != null);
		if (!known.length) return preferred;

		if (ranks[preferred] > ranks[known[0]]) return known[0];
		if (ranks[preferred] < ranks[known[known.length - 1]]) return known[known.length - 1];

		if (fallback === 'highest') {
			for (let rank = ranks[preferred] + 1; rank <= 8; rank++) {
				const match = known.find(item => ranks[item] === rank);
				if (match) return match;
			}
		} else {
			for (let rank = ranks[preferred] - 1; rank >= 0; rank--) {
				const match = known.find(item => ranks[item] === rank);
				if (match) return match;
			}
		}

		return known[0];
	},

	getChannel() {
		const artist = navigator.mediaSession?.metadata?.artist?.trim();
		if (artist) return artist;

		const link = document.querySelector('ytd-watch-metadata ytd-channel-name a, #owner #channel-name a, ytd-channel-name a');
		return link?.textContent?.trim() || '';
	},

	getOverride(channel, overrides) {
		if (!channel || !overrides || typeof overrides !== 'object') return null;
		const entry = overrides[channel];
		return entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : null;
	},

	resolveQuality(settings, channel) {
		const featureOn = !!settings?.perChannelPlayback;
		const override = featureOn ? this.getOverride(channel, settings.perChannelOverrides) : null;
		const channelQuality = override?.quality || '';
		const hasChannelCap = !!(override && Object.prototype.hasOwnProperty.call(override, 'qualityCap'));
		const globalQuality = settings?.videoQuality || '';

		return {
			quality: channelQuality || globalQuality,
			channelQuality,
			cap: hasChannelCap ? (override.qualityCap || '') : (settings?.autoMaxQualityCap || ''),
			channelCap: hasChannelCap,
			explicit: !!(channelQuality || globalQuality)
		};
	},

	resolveLeveling(settings, channel) {
		const featureOn = !!settings?.perChannelPlayback;
		const override = featureOn ? this.getOverride(channel, settings.perChannelOverrides) : null;
		const hasChannelToggle = !!(override && Object.prototype.hasOwnProperty.call(override, 'volumeLeveling'));
		const channelTarget = override && Number.isFinite(+override.volumeLevelingTarget) ? +override.volumeLevelingTarget : null;
		const globalTarget = Number.isFinite(+settings?.volumeLevelingTarget) ? +settings.volumeLevelingTarget : this.defaultTargetDb;

		return {
			enabled: hasChannelToggle ? !!override.volumeLeveling : !!settings?.volumeLeveling,
			target: channelTarget ?? globalTarget,
			channelToggle: hasChannelToggle,
			channelTarget: channelTarget != null
		};
	},

	normalizeOverride(entry) {
		if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;

		const next = {};
		if (entry.quality) next.quality = String(entry.quality);
		if (Object.prototype.hasOwnProperty.call(entry, 'qualityCap')) next.qualityCap = entry.qualityCap ? String(entry.qualityCap) : '';
		if (typeof entry.volumeLeveling === 'boolean') next.volumeLeveling = entry.volumeLeveling;
		if (entry.volumeLevelingTarget !== '' && entry.volumeLevelingTarget != null && Number.isFinite(+entry.volumeLevelingTarget)) {
			next.volumeLevelingTarget = +entry.volumeLevelingTarget;
		}

		return Object.keys(next).length ? next : null;
	}
};

ytTweaks.tweaks.push(function (settings) {
	if (!settings.perChannelPlayback) {
		ytTweaks.perChannelPlayback?.storageChanged();
		delete ytTweaks.perChannelPlayback;
		return;
	}

	const helpers = ytTweaks.perChannelPlaybackHelpers;
	let overrides = cloneOverrides(settings.perChannelOverrides);
	let applying = false;
	let tries = 0;
	let timer;
	let button;
	let panel;

	function cloneOverrides(value) {
		const next = {};
		if (!value || typeof value !== 'object') return next;
		for (const [channel, entry] of Object.entries(value)) {
			const normalized = helpers.normalizeOverride(entry);
			if (channel && normalized) next[channel] = normalized;
		}
		return next;
	}

	function getPlayer() {
		return document.getElementById('movie_player');
	}

	function isWatchPage() {
		return location.pathname === '/watch';
	}

	function isAd(player) {
		return player?.classList?.contains('ad-showing') || String(player?.className || '').includes('ad-showing');
	}

	function applyChannelQuality() {
		if (!isWatchPage()) return false;

		const player = getPlayer();
		if (!player?.setPlaybackQualityRange) return false;
		if (isAd(player)) return false;

		const channel = helpers.getChannel();
		const resolved = helpers.resolveQuality({ ...settings, perChannelOverrides: overrides }, channel);
		if (!resolved.channelQuality) return true;

		const available = player.getAvailableQualityLevels?.() || [];
		const quality = helpers.pickAvailableQuality(available, resolved.channelQuality, settings.vqFallback);

		applying = true;
		try {
			player.setPlaybackQualityRange(quality, quality);
			player.setPlaybackQualityRange(quality);
		} finally {
			queueMicrotask(() => { applying = false; });
		}
		return true;
	}

	function scheduleApply() {
		tries = 0;
		clearTimeout(timer);
		retry();
		ensureButton();
	}

	function retry() {
		if (applyChannelQuality() || tries >= 8) return;
		tries++;
		timer = setTimeout(retry, 250);
	}

	function saveOverrides() {
		document.dispatchEvent(new CustomEvent('yttwSaveSetting', {
			detail: { perChannelOverrides: overrides }
		}));
	}

	function setOverride(channel, entry) {
		if (!channel) return;
		const normalized = helpers.normalizeOverride(entry);
		if (normalized) overrides[channel] = normalized;
		else delete overrides[channel];
		saveOverrides();
		scheduleApply();
		ytTweaks.volumeLeveling?.applyLeveling?.();
	}

	function ensureButton() {
		if (!isWatchPage()) return;

		const player = getPlayer();
		const controls = player?.querySelector?.('.ytp-right-controls');
		if (!controls) return;

		if (!button) {
			button = document.createElement('button');
			button.className = 'ytp-button yttw-per-channel-playback';
			button.type = 'button';
			button.insertAdjacentHTML('afterbegin', '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path d="M4 6h16v2H4V6zm0 5h10v2H4v-2zm0 5h16v2H4v-2zm12.5-6.5 1.5 1.5 3-3 1.4 1.4-4.4 4.4-2.9-2.9 1.4-1.4z"/></svg>');
			button.addEventListener('click', togglePanel);
			ytTweaks.getMessage?.('set_channel_playback')?.then?.(function (strg) {
				if (!strg) return;
				button.title = strg;
				button.setAttribute('aria-label', strg);
			});
		}

		const speedButton = controls.querySelector('.yttw-channel-speed') || [...controls.querySelectorAll('button')].find(el => {
			const label = `${el.title || ''} ${el.getAttribute('aria-label') || ''}`.toLowerCase();
			return label.includes('channel speed') || label.includes('kanalgeschwindigkeit') || label.includes('velocidade do canal');
		});

		if (speedButton?.parentElement === controls) {
			if (speedButton.nextSibling) controls.insertBefore(button, speedButton.nextSibling);
			else controls.appendChild(button);
		} else if (button.parentElement !== controls) {
			controls.prepend(button);
		}

		updateButtonState();
	}

	function updateButtonState() {
		if (!button) return;
		const channel = helpers.getChannel();
		const override = helpers.getOverride(channel, overrides);
		button.setAttribute('aria-pressed', override ? 'true' : 'false');
		button.style.opacity = override ? '1' : '0.85';
	}

	function togglePanel(e) {
		e?.preventDefault?.();
		e?.stopPropagation?.();
		if (panel?.parentElement) {
			closePanel();
			return;
		}
		openPanel();
	}

	function closePanel() {
		panel?.remove();
	}

	function openPanel() {
		const player = getPlayer();
		if (!player) return;

		const channel = helpers.getChannel();
		const override = helpers.getOverride(channel, overrides) || {};
		panel = document.createElement('div');
		panel.className = 'yttw-per-channel-panel';
		panel.setAttribute('role', 'dialog');

		const qualityOptions = ['', ...helpers.qualities];
		const title = document.createElement('div');
		title.className = 'yttw-per-channel-title';
		panel.appendChild(title);
		panel.appendChild(makeField('quality', 'select'));
		panel.appendChild(makeField('qualityCap', 'select'));
		panel.appendChild(makeField('volumeLeveling', 'select'));
		panel.appendChild(makeField('volumeLevelingTarget', 'input'));

		const actions = document.createElement('div');
		actions.className = 'yttw-per-channel-actions';
		const clearBtn = document.createElement('button');
		clearBtn.type = 'button';
		clearBtn.dataset.action = 'clear';
		const saveBtn = document.createElement('button');
		saveBtn.type = 'button';
		saveBtn.dataset.action = 'save';
		actions.append(clearBtn, saveBtn);
		panel.appendChild(actions);

		fillQualitySelect(panel.querySelector('[data-override="quality"]'), qualityOptions, override.quality || '', true);
		fillQualitySelect(panel.querySelector('[data-override="qualityCap"]'), ['__global__', '', ...helpers.qualities], Object.prototype.hasOwnProperty.call(override, 'qualityCap') ? (override.qualityCap || '') : '__global__', false);

		const levelingSelect = panel.querySelector('[data-override="volumeLeveling"]');
		for (const value of ['', 'on', 'off']) {
			const option = document.createElement('option');
			option.value = value;
			levelingSelect.appendChild(option);
		}
		levelingSelect.value = override.volumeLeveling === true ? 'on' : override.volumeLeveling === false ? 'off' : '';
		panel.querySelector('[data-override="volumeLevelingTarget"]').value = override.volumeLevelingTarget ?? '';

		player.appendChild(panel);
		localizePanel(channel);
		panel.querySelector('[data-action="save"]').addEventListener('click', savePanel);
		panel.querySelector('[data-action="clear"]').addEventListener('click', function () {
			setOverride(channel, null);
			closePanel();
		});
	}

	function makeField(name, kind) {
		const label = document.createElement('label');
		const span = document.createElement('span');
		span.dataset.field = name;
		const control = document.createElement(kind);
		control.dataset.override = name;
		if (kind === 'input') {
			control.type = 'number';
			control.step = '0.1';
		}
		label.append(span, control);
		return label;
	}

	function fillQualitySelect(select, values, selected, includeGlobal) {
		select.innerHTML = '';
		for (const value of values) {
			const option = document.createElement('option');
			option.value = value;
			option.textContent = qualityLabel(value, includeGlobal);
			select.appendChild(option);
		}
		select.value = selected;
	}

	function qualityLabel(value, includeGlobal) {
		if (value === '' && includeGlobal) return 'Global';
		if (value === '__global__') return 'Global';
		if (value === '') return 'No cap';
		const labels = {
			highres: '4320p',
			hd2160: '2160p',
			hd1440: '1440p',
			hd1080: '1080p',
			hd720: '720p',
			large: '480p',
			medium: '360p',
			small: '240p',
			tiny: '144p'
		};
		return labels[value] || value;
	}

	function localizePanel(channel) {
		if (!panel) return;
		panel.querySelector('.yttw-per-channel-title').textContent = channel || '';
		const fields = {
			quality: 'per_channel_quality',
			qualityCap: 'per_channel_quality_cap',
			volumeLeveling: 'volume_leveling',
			volumeLevelingTarget: 'volume_leveling_target'
		};

		for (const [field, key] of Object.entries(fields)) {
			const el = panel.querySelector(`[data-field="${field}"]`);
			if (el) el.textContent = key;
			ytTweaks.getMessage?.(key)?.then?.(function (strg) {
				if (el && strg) el.textContent = strg;
			});
		}

		const globalOption = panel.querySelector('[data-override="volumeLeveling"] option[value=""]');
		const onOption = panel.querySelector('[data-override="volumeLeveling"] option[value="on"]');
		const offOption = panel.querySelector('[data-override="volumeLeveling"] option[value="off"]');
		if (globalOption) globalOption.textContent = 'Global';
		if (onOption) onOption.textContent = 'On';
		if (offOption) offOption.textContent = 'Off';

		ytTweaks.getMessage?.('use_global_setting')?.then?.(function (strg) {
			if (!strg || !panel) return;
			if (globalOption) globalOption.textContent = strg;
			for (const option of panel.querySelectorAll('option[value=""], option[value="__global__"]')) {
				if (option.value === '' && option.parentElement?.dataset.override === 'qualityCap') continue;
				option.textContent = strg;
			}
		});
		ytTweaks.getMessage?.('per_channel_leveling_on')?.then?.(function (strg) { if (onOption && strg) onOption.textContent = strg; });
		ytTweaks.getMessage?.('off')?.then?.(function (strg) { if (offOption && strg) offOption.textContent = strg; });
		ytTweaks.getMessage?.('no_quality_cap')?.then?.(function (strg) {
			const option = panel?.querySelector('[data-override="qualityCap"] option[value=""]');
			if (option && strg) option.textContent = strg;
		});

		const saveBtn = panel.querySelector('[data-action="save"]');
		const clearBtn = panel.querySelector('[data-action="clear"]');
		saveBtn.textContent = 'Save';
		clearBtn.textContent = 'Clear';
		ytTweaks.getMessage?.('save_channel_override')?.then?.(function (strg) { if (saveBtn && strg) saveBtn.textContent = strg; });
		ytTweaks.getMessage?.('clear_channel_override')?.then?.(function (strg) { if (clearBtn && strg) clearBtn.textContent = strg; });
	}

	function savePanel() {
		if (!panel) return;
		const channel = helpers.getChannel();
		const quality = panel.querySelector('[data-override="quality"]').value;
		const qualityCap = panel.querySelector('[data-override="qualityCap"]').value;
		const leveling = panel.querySelector('[data-override="volumeLeveling"]').value;
		const target = panel.querySelector('[data-override="volumeLevelingTarget"]').value;
		const entry = {};

		if (quality) entry.quality = quality;
		if (qualityCap !== '__global__') entry.qualityCap = qualityCap;
		if (leveling === 'on') entry.volumeLeveling = true;
		if (leveling === 'off') entry.volumeLeveling = false;
		if (target !== '') entry.volumeLevelingTarget = +target;

		setOverride(channel, entry);
		closePanel();
	}

	function injectStyles() {
		if (document.getElementById('yttw-per-channel-style')) return;
		const style = document.createElement('style');
		style.id = 'yttw-per-channel-style';
		style.textContent = `
			.yttw-per-channel-panel {
				position: absolute;
				right: 12px;
				bottom: 56px;
				z-index: 80;
				min-width: 240px;
				padding: 12px;
				border-radius: 12px;
				background: rgba(28, 28, 28, 0.96);
				color: #fff;
				font: 13px/1.4 Roboto, Arial, sans-serif;
				box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
			}
			.yttw-per-channel-title { font-weight: 600; margin-bottom: 8px; }
			.yttw-per-channel-panel label { display: flex; justify-content: space-between; gap: 8px; margin: 6px 0; align-items: center; }
			.yttw-per-channel-panel select, .yttw-per-channel-panel input { max-width: 120px; }
			.yttw-per-channel-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }
			.yttw-per-channel-actions button { cursor: pointer; }
		`;
		(document.head || document.documentElement).appendChild(style);
	}

	injectStyles();
	document.addEventListener('loadstart', scheduleApply, true);
	document.addEventListener('yt-navigate-finish', scheduleApply);
	document.addEventListener('playing', scheduleApply, true);

	ytTweaks.perChannelPlayback = {
		get overrides() { return overrides; },
		get applying() { return applying; },
		applyChannelQuality,
		setOverride,
		openPanel,
		storageChanged() {
			clearTimeout(timer);
			document.removeEventListener('loadstart', scheduleApply, true);
			document.removeEventListener('yt-navigate-finish', scheduleApply);
			document.removeEventListener('playing', scheduleApply, true);
			button?.remove();
			closePanel();
			document.getElementById('yttw-per-channel-style')?.remove();
		}
	};

	scheduleApply();
});
