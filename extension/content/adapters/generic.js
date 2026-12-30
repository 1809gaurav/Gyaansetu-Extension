/* Generic adapter, used for Physics Wallah, Unacademy and anything unrecognised.
   Dedicated adapters were not added: those sites are login-walled and their player
   DOM was not available to inspect for stable selectors. Do not invent selectors.
   Captions use HTML5 textTracks when the player exposes them; otherwise setCaptions
   returns false. Hotkeys, voice and Read Screen use the largest visible <video>. */
(() => {
  const AED = window.AED;
  if (!AED) return;
  AED.genericAdapter = {
    name: 'generic',
    match: () => true,
    findVideo: null,
    playerContainer: (video) => video?.parentElement || null,
    setCaptions(on) {
      const video = AED.getPrimaryVideo?.() || document.querySelector('video');
      if (!video?.textTracks?.length) return false;
      let found = false;
      for (const track of video.textTracks) {
        if (track.kind === 'captions' || track.kind === 'subtitles') {
          track.mode = on ? 'showing' : 'hidden';
          found = true;
        }
      }
      return found;
    },
    onNavigate: () => {}
  };
})();
