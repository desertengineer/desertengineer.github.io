// MyBid rewarded video (VAST spot 2032962) played through the Google IMA SDK.
// showRewardedVideo(done) calls done(true) only when the video was watched to the end.
(function () {
    const TAG = 'https://vast.vstserv.com/vast?spot_id=2032962';
    let busy = false;
    window.showRewardedVideo = function (done) {
        if (busy) return;
        if (!window.google || !google.ima) return done(false);
        busy = true;
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#000';
        const video = document.createElement('video');
        video.playsInline = true;
        video.style.cssText = 'width:100%;height:100%';
        const slot = document.createElement('div');
        slot.style.cssText = 'position:absolute;inset:0';
        box.append(video, slot);
        document.body.appendChild(box);

        let manager, loader, container, watched = false, finished = false;
        let timer = setTimeout(() => finish(), 12000);
        function finish() {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            if (manager) manager.destroy();
            if (loader) loader.destroy();
            if (container) container.destroy();
            box.remove();
            busy = false;
            done(watched);
        }
        try {
            const ima = google.ima;
            container = new ima.AdDisplayContainer(slot, video);
            container.initialize();
            loader = new ima.AdsLoader(container);
            loader.addEventListener(ima.AdErrorEvent.Type.AD_ERROR, finish);
            loader.addEventListener(ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED, (e) => {
                manager = e.getAdsManager(video);
                const on = (type, fn) => manager.addEventListener(type, fn);
                on(ima.AdErrorEvent.Type.AD_ERROR, finish);
                on(ima.AdEvent.Type.STARTED, () => clearTimeout(timer));
                on(ima.AdEvent.Type.COMPLETE, () => { watched = true; });
                on(ima.AdEvent.Type.SKIPPED, finish);
                on(ima.AdEvent.Type.USER_CLOSE, finish);
                on(ima.AdEvent.Type.ALL_ADS_COMPLETED, finish);
                manager.init(window.innerWidth, window.innerHeight, ima.ViewMode.NORMAL);
                manager.start();
            });
            const request = new ima.AdsRequest();
            request.adTagUrl = TAG;
            request.linearAdSlotWidth = window.innerWidth;
            request.linearAdSlotHeight = window.innerHeight;
            loader.requestAds(request);
        } catch (err) {
            finish();
        }
    };
})();
