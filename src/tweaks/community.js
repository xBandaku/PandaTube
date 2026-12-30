ytTweaks.fetchCommunityApi = function (url) {
    return new Promise(function (resolve, reject) {
        const id = 'yttwcf' + Math.random().toString(36).slice(2) + Date.now().toString(36);

        function handler(e) {
            let payload = e.detail;
            if (typeof payload == 'string') {
                try { payload = JSON.parse(payload); }
                catch { return; }
            }
            if (!payload || payload.id != id) return;
            document.removeEventListener('yttwCommunityResponse', handler);
            if (payload.ok) resolve(payload.data);
            else reject(payload);
        }

        document.addEventListener('yttwCommunityResponse', handler);
        document.dispatchEvent(new CustomEvent('yttwCommunityRequest', {
            detail: JSON.stringify({ id: id, url: url })
        }));
    });
};

ytTweaks.getWatchVideoId = function () {
    if (location.pathname.includes('/shorts/')) return location.pathname.split('/shorts/')[1]?.split(/[/?#]/)[0] || null;
    if (location.pathname.includes('/live/')) return location.pathname.split('/live/')[1]?.split(/[/?#]/)[0] || null;
    if (location.pathname.includes('/embed/')) return location.pathname.split('/embed/')[1]?.split(/[/?#]/)[0] || null;
    return new URLSearchParams(location.search).get('v');
};
