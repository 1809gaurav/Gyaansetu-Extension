/* Read Screen: capture the player (via background), send to the AI endpoint, speak the result. */
(() => {
  const AED = window.AED;
  if (!AED) return;
  let reqId = 0;
  let pending = false;

  AED.modules.readScreen = {
    async run() {
      const startedAt = performance.now();
      // Pressing again while busy or speaking cancels.
      if (pending) { reqId++; pending = false; AED.stopAll(); AED.say('Cancelled.'); return; }
      if (AED.speaking || AED.audioPlaying) { AED.stopAll(); AED.say('Stopped.'); return; }

      const video = AED.getPrimaryVideo();
      if (!video) {
        console.info('Read Screen timings:', { grabMs: 0, roundTripMs: 0, totalMs: Math.round(performance.now() - startedAt) });
        AED.say('No video found on this page.', { speak: true });
        return;
      }

      AED.closePanel();
      const grabStartedAt = performance.now();
      const frame = AED.captureVideoFrame(video);
      const grabMs = Math.round(performance.now() - grabStartedAt);
      const localGeometry = AED.videoGeometry(video);
      const topGeometry = frame.status === 'ok' || frame.status === 'black'
        ? null
        : await AED.topFrameRect(localGeometry.elementRect);
      const geometry = topGeometry
        ? {
          ...localGeometry,
          elementRect: topGeometry.rect,
          viewportWidth: topGeometry.viewportWidth,
          viewportHeight: topGeometry.viewportHeight
        }
        : null;

      const myId = ++reqId;
      pending = true;
      AED.say('Reading…', { ms: 8000 });
      const res = await AED.sendBG({
        type: 'READ_SCREEN',
        reqId: myId,
        geometry,
        imageBase64: frame.status === 'ok' ? frame.imageBase64 : undefined,
        imageWidth: frame.status === 'ok' ? Math.min(frame.width, 1280) : undefined,
        imageHeight: frame.status === 'ok'
          ? Math.round(frame.height * Math.min(1, 1280 / Math.max(frame.width, frame.height)))
          : undefined,
        imageSizeBytes: frame.sizeBytes,
        cropRect: frame.status === 'ok' ? { x: 0, y: 0, width: frame.width, height: frame.height } : undefined,
        captureStatus: frame.status,
        grabMs,
        lang: AED.settings?.speechLang || 'en-IN'
      });
      const totalMs = Math.round(performance.now() - startedAt);
      console.info('Read Screen timings:', {
        grabMs: res.grabMs ?? grabMs,
        roundTripMs: res.roundTripMs || 0,
        totalMs
      });
      if (myId !== reqId) return; // cancelled or superseded
      pending = false;

      if (res.error) { AED.say(res.error, { speak: true, ms: 6000 }); return; }
      AED.showPanel({
        title: 'Text read from the screen',
        text: res.text,
        copy: true,
        footer: `Read in ${(totalMs / 1000).toFixed(1)} s`,
        imageBase64: res.previewImageBase64,
        capture: res.capture
      });
      AED.announce('Reading complete. Text is shown on screen.');
      let played = false;
      if (res.audioBase64) played = await AED.playAudio(res.audioBase64);
      if (!played) AED.speak(res.spokenText || res.text);
    }
  };
})();
