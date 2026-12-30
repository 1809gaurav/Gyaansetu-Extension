/* Voice commands (motor impairment): SpeechRecognition + a small keyword parser. */
(() => {
  const AED = window.AED;
  if (!AED) return;

  const NUM = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60,
    ek: 1, do: 2, teen: 3, chaar: 4, paanch: 5, das: 10, bees: 20
  };

  // Pure function so it can be unit-tested: text -> { action, ... } or null
  function parse(raw) {
    let t = (raw || '').toLowerCase().replace(/[,!?]|\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|sixty|ek|do|teen|chaar|paanch|das|bees)\b/g, (m) => NUM[m]);
    t = t.replace(/(शून्य|एक|दो|तीन|चार|पांच|पाँच|दस|बीस)/g, (m) => ({ शून्य: 0, एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, दस: 10, बीस: 20 })[m]);
    t = t.replace(/(\d+)\s*(point|dot)\s*(\d+)/g, '$1.$3');
    const n = (m) => (m ? parseFloat(m) : null);

    if (/\b(stop listening|voice off|mic off)\b/.test(t)) return { action: 'stopListening' };
    if (t === 'stop') return { action: 'stop' };
    if (/\bread (?:(?:the|this) )?screen\b/.test(t)) return { action: 'readScreen' };
    if (/\bfocus( mode)? off\b|\bexit focus\b/.test(t)) return { action: 'focus', on: false };
    if (/\bfocus( mode)?( on)?\b/.test(t)) return { action: 'focus', on: true };
    if (/\bcaptions? off\b|\bsubtitles? off\b/.test(t)) return { action: 'captions', on: false };
    if (/\bcaptions?( on)?\b|\bsubtitles?( on)?\b/.test(t)) return { action: 'captions', on: true };
    if (/\bunmute\b/.test(t)) return { action: 'mute', on: false };
    if (/\bmute\b/.test(t)) return { action: 'mute', on: true };
    if (/\b(exit|leave) full ?screen\b/.test(t)) return { action: 'fullscreen', on: false };
    if (/\bfull ?screen\b/.test(t)) return { action: 'fullscreen', on: true };

    let m;
    if ((m = t.match(/\bspeed (?:to )?(\d+(?:\.\d+)?)/))) return { action: 'speed', value: n(m[1]) };
    if (/\b(faster|speed up|increase speed|fast her)\b/.test(t)) return { action: 'speedDelta', delta: 0.25 };
    if (/\b(slower|slow down|decrease speed|reduce speed)\b/.test(t)) return { action: 'speedDelta', delta: -0.25 };

    if ((m = t.match(/\b(?:rewind|go back|back|backward|skip back|peeche)\b(?: (\d+))?(?: seconds?)?/) || t.match(/(?:पीछे)(?:\s+(\d+))?(?:\s+सेकंड)?/))) return { action: 'seek', seconds: -(n(m[1]) || 10) };
    if ((m = t.match(/\b(?:fast forward|forward|skip(?: forward)?|ahead|aage)\b(?: (\d+))?(?: seconds?)?/) || t.match(/(?:आगे)(?:\s+(\d+))?(?:\s+सेकंड)?/))) return { action: 'seek', seconds: n(m[1]) || 10 };

    if (/\b(pause|ruko|roko|stop video|pastor)\b/.test(t) || /(?:^|\s)(?:रुको|रोकें|रोको)(?:\s|$)/.test(t)) return { action: 'pause' };
    if (/\b(play|resume|chalao|shuru|start)\b/.test(t) || /(?:^|\s)(?:चलाओ|चलो|शुरू)(?:\s|$)/.test(t)) return { action: 'play' };
    return null;
  }

  function mic(on) {
    document.querySelector('.aed-mic')?.remove();
    if (!on) return;
    (document.fullscreenElement || document.documentElement).append(
      AED.el('div', { class: 'aed-mic aed-ui', role: 'status' }, [AED.el('span', { class: 'aed-dot', 'aria-hidden': 'true' }), 'Listening for commands'])
    );
  }

  function run(cmd) {
    const act = cmd.action;
    if (act === 'stopListening') return V.stop();
    if (act === 'stop') { AED.stopAll(); return AED.say('Stopped'); }
    if (act === 'readScreen') return AED.modules.readScreen.run();
    if (act === 'focus') { AED.setPref({ focusModeEnabled: cmd.on }); return AED.say(cmd.on ? 'Focus mode on' : 'Focus mode off'); }
    if (act === 'captions') {
      AED.setPref({ captionsEnabled: cmd.on });
      const ok = AED.adapter?.setCaptions?.(cmd.on);
      return AED.say(ok ? (cmd.on ? 'Captions on' : 'Captions off') : 'Captions are not available on this video');
    }
    const v = AED.getPrimaryVideo();
    if (!v) return AED.say('No video found');
    switch (act) {
      case 'pause': v.pause(); return AED.say('Paused');
      case 'play': return v.play().then(() => AED.say('Playing')).catch(() => AED.say('Could not play this video'));
      case 'seek': {
        const dur = isFinite(v.duration) ? v.duration : Infinity;
        v.currentTime = Math.min(dur, Math.max(0, v.currentTime + cmd.seconds));
        return AED.say(`${cmd.seconds < 0 ? 'Back' : 'Forward'} ${Math.abs(cmd.seconds)} seconds`);
      }
      case 'speed': case 'speedDelta': {
        const next = act === 'speed' ? cmd.value : v.playbackRate + cmd.delta;
        v.playbackRate = Math.min(4, Math.max(0.25, next));
        return AED.say(`Speed ${v.playbackRate}x`);
      }
      case 'mute': v.muted = cmd.on; return AED.say(cmd.on ? 'Muted' : 'Unmuted');
      case 'fullscreen': {
        if (cmd.on) {
          const box = AED.adapter?.playerContainer?.(v) || v.parentElement || v;
          box.requestFullscreen?.().catch(() => AED.say('Fullscreen was blocked by the page'));
          return AED.say('Fullscreen');
        }
        document.exitFullscreen?.();
        return AED.say('Exited fullscreen');
      }
    }
  }

  const V = (AED.modules.voice = {
    active: false,
    rec: null,
    parse,
    toggle() { return V.active ? V.stop() : V.start(); },
    start() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return AED.say('Voice commands are not supported in this browser. Try Chrome or Edge.', { speak: true });
      V.active = true;
      const rec = (V.rec = new SR());
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = AED.settings?.speechLang || 'en-IN';
      rec.onresult = (e) => {
        for (let index = e.resultIndex; index < e.results.length; index += 1) {
          const result = e.results[index];
          if (!result.isFinal) continue;
          const text = result[0].transcript.trim();
          const cmd = parse(text);
          if ((AED.speaking || AED.audioPlaying) && cmd?.action !== 'stop') continue;
          if (!cmd) { AED.toast(`Didn’t catch a command: “${text}”`, 2500); continue; }

          const heardAt = performance.now();
          const work = run(cmd);
          console.info('Voice command heard->executed ms:', Math.round(performance.now() - heardAt));
          if (work?.catch) work.catch((error) => console.error('Voice command failed:', error));
        }
      };
      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          V.active = false;
          mic(false);
          AED.say('Microphone is blocked. Allow the microphone for this site in your browser’s site settings, then try again.', { speak: true, ms: 8000 });
        } else if (e.error === 'language-not-supported') {
          V.active = false;
          mic(false);
          AED.say(`Speech recognition does not support ${rec.lang}. Change the speech language in your accessibility settings.`, { speak: true, ms: 8000 });
        }
      };
      rec.onend = () => { if (V.active) setTimeout(() => { try { rec.start(); } catch (e) {} }, 300); };
      try {
        rec.start();
      } catch (error) {
        V.active = false;
        mic(false);
        console.error('Could not start voice recognition:', error);
        AED.say('Could not start voice recognition. Check microphone permission for this site, then try again.', { speak: true, ms: 8000 });
        return;
      }
      mic(true);
      AED.say('Voice commands on. Say pause, play, rewind, forward, or speed.');
    },
    stop() {
      V.active = false;
      try { V.rec?.stop(); } catch (e) {}
      mic(false);
      AED.say('Voice commands off');
    }
  });
})();
