import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { MOTION, particleCountForWidth, reduceParticleCount } from './motion';

const GLYPH_SETS = [
  ['Latin', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', 'é', 'ñ', 'ø', 'ß']],
  ['Devanagari', ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ए', 'ऐ', 'ओ', 'औ', 'क', 'ख', 'ग', 'घ', 'च', 'छ', 'ज', 'झ', 'ट', 'ठ', 'ड', 'ढ', 'त', 'थ', 'द', 'ध', 'न', 'प', 'फ', 'ब', 'भ', 'म', 'य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह', 'ज्ञ', 'क्ष', 'त्र', 'श्र', 'स्त्र', 'क्त', 'द्व', 'प्र', 'क्र', 'ग्र', 'ज्ज', 'त्त', 'न्न', 'द्भ', 'ह्म']],
  ['Bengali', ['অ', 'আ', 'ই', 'ঈ', 'উ', 'ঊ', 'এ', 'ঐ', 'ও', 'ঔ', 'ক', 'খ', 'গ', 'ঘ', 'চ', 'ছ', 'জ', 'ঝ', 'ট', 'ঠ', 'ড', 'ঢ', 'ত', 'থ', 'দ', 'ধ', 'ন', 'প', 'ফ', 'ব', 'ভ', 'ম', 'য', 'র', 'ল', 'শ', 'ষ', 'স', 'হ', 'ক্ষ', 'জ্ঞ', 'ত্র', 'শ্র', 'স্ত্র', 'ক্ত', 'দ্ব']],
  ['Tamil', ['அ', 'ஆ', 'இ', 'ஈ', 'உ', 'ஊ', 'எ', 'ஏ', 'ஐ', 'ஒ', 'ஓ', 'ஔ', 'க', 'ங', 'ச', 'ஞ', 'ட', 'ண', 'த', 'ந', 'ப', 'ம', 'ய', 'ர', 'ல', 'வ', 'ழ', 'ள', 'ற', 'ன', 'க்ஷ', 'ஸ்ரீ']],
  ['Telugu', ['అ', 'ఆ', 'ఇ', 'ఈ', 'ఉ', 'ఊ', 'ఎ', 'ఏ', 'ఐ', 'ఒ', 'ఓ', 'ఔ', 'క', 'ఖ', 'గ', 'ఘ', 'చ', 'జ', 'ట', 'డ', 'త', 'ద', 'న', 'ప', 'బ', 'మ', 'య', 'ర', 'ల', 'వ', 'శ', 'ష', 'స', 'హ', 'క్ష', 'జ్ఞ', 'త్ర', 'శ్ర', 'స్త్ర', 'క్త', 'ద్వ']],
  ['Kannada', ['ಅ', 'ಆ', 'ಇ', 'ಈ', 'ಉ', 'ಊ', 'ಎ', 'ಏ', 'ಐ', 'ಒ', 'ಓ', 'ಔ', 'ಕ', 'ಖ', 'ಗ', 'ಘ', 'ಚ', 'ಜ', 'ಟ', 'ಡ', 'ತ', 'ದ', 'ನ', 'ಪ', 'ಬ', 'ಮ', 'ಯ', 'ರ', 'ಲ', 'ವ', 'ಶ', 'ಷ', 'ಸ', 'ಹ', 'ಕ್ಷ', 'ಜ್ಞ', 'ತ್ರ', 'ಶ್ರ', 'ಸ್ತ್ರ', 'ಕ್ತ', 'ದ್ವ']],
  ['Malayalam', ['അ', 'ആ', 'ഇ', 'ഈ', 'ഉ', 'ഊ', 'എ', 'ഏ', 'ഐ', 'ഒ', 'ഓ', 'ഔ', 'ക', 'ഖ', 'ഗ', 'ഘ', 'ച', 'ജ', 'ട', 'ഡ', 'ത', 'ദ', 'ന', 'പ', 'ബ', 'മ', 'യ', 'ര', 'ല', 'വ', 'ശ', 'ഷ', 'സ', 'ഹ', 'ക്ഷ', 'ജ്ഞ', 'ത്ര', 'ശ്ര', 'സ്ത്ര', 'ക്ത', 'ദ്വ']],
  ['Gujarati', ['અ', 'આ', 'ઇ', 'ઈ', 'ઉ', 'ઊ', 'એ', 'ઐ', 'ઓ', 'ઔ', 'ક', 'ખ', 'ગ', 'ઘ', 'ચ', 'જ', 'ટ', 'ડ', 'ત', 'દ', 'ન', 'પ', 'બ', 'મ', 'ય', 'ર', 'લ', 'વ', 'શ', 'ષ', 'સ', 'હ', 'ક્ષ', 'જ્ઞ', 'ત્ર', 'શ્ર', 'સ્ત્ર', 'ક્ત', 'દ્વ']],
  ['Gurmukhi', ['ਅ', 'ਆ', 'ਇ', 'ਈ', 'ਉ', 'ਊ', 'ਏ', 'ਐ', 'ਓ', 'ਔ', 'ਕ', 'ਖ', 'ਗ', 'ਘ', 'ਚ', 'ਜ', 'ਟ', 'ਡ', 'ਤ', 'ਦ', 'ਨ', 'ਪ', 'ਬ', 'ਮ', 'ਯ', 'ਰ', 'ਲ', 'ਵ', 'ਸ਼', 'ਸ', 'ਹ', 'ੱਕ', 'ੱਚ', 'ੱਤ', 'ੱਪ']],
  ['Odia', ['ଅ', 'ଆ', 'ଇ', 'ଈ', 'ଉ', 'ଊ', 'ଏ', 'ଐ', 'ଓ', 'ଔ', 'କ', 'ଖ', 'ଗ', 'ଘ', 'ଚ', 'ଜ', 'ଟ', 'ଡ', 'ତ', 'ଦ', 'ନ', 'ପ', 'ବ', 'ମ', 'ଯ', 'ର', 'ଲ', 'ୱ', 'ଶ', 'ଷ', 'ସ', 'ହ', 'କ୍ଷ', 'ଜ୍ଞ', 'ତ୍ର', 'ଶ୍ର', 'ସ୍ତ୍ର', 'କ୍ତ', 'ଦ୍ୱ']],
  ['Japanese', ['あ', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'こ', 'さ', 'し', 'す', 'せ', 'そ', 'ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'キ', 'ク', 'ケ', 'コ', 'サ', 'シ', 'ス', 'セ', 'ソ', '学', '習', '数学', '図形', '式', '円', '漢字']],
  ['Korean', ['가', '나', '다', '라', '마', '바', '사', '아', '자', '차', '카', '타', '파', '하', '학교', '수학', '공식', '도형', '그래프', '학생']],
  ['Chinese', ['学', '習', '数', '学', '公', '式', '图', '形', '函', '数', '解', '题', '线', '段', '圆', '角', '数列', '方程', '几何', '函数', '图表', '知识']],
  ['Arabic', ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'لا', 'في', 'علم']],
  ['Cyrillic', ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ё', 'Ж', 'З', 'И', 'Й', 'К', 'Л', 'М', 'Н', 'О', 'П', 'Р', 'С', 'Т', 'У', 'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ъ', 'Ы', 'Ь', 'Э', 'Ю', 'Я', 'учёба', 'формула']],
  ['Greek', ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'Ζ', 'Η', 'Θ', 'Ι', 'Κ', 'Λ', 'Μ', 'Ν', 'Ξ', 'Ο', 'Π', 'Ρ', 'Σ', 'Τ', 'Υ', 'Φ', 'Χ', 'Ψ', 'Ω', 'α', 'β', 'γ', 'δ', 'θ', 'λ', 'π', 'σ', 'φ', 'ω', 'μαθηματικά']],
  ['Thai', ['ก', 'ข', 'ค', 'ง', 'จ', 'ฉ', 'ช', 'ซ', 'ญ', 'ฎ', 'ฏ', 'ฐ', 'ฑ', 'ณ', 'ด', 'ต', 'ถ', 'ท', 'น', 'บ', 'ป', 'ผ', 'ฝ', 'พ', 'ฟ', 'ม', 'ย', 'ร', 'ล', 'ว', 'ศ', 'ส', 'ห', 'อ', 'ฮ', 'เรียน', 'สูตร']]
];
const GLYPHS = GLYPH_SETS.flatMap(([, glyphs]) => glyphs);
const LETTER_PALETTE = ['#14532D', '#166534', '#1F5A40', '#2E7D57', '#3F9D6B', '#6CC28F'];

export function AmbientEffects() {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const pointer = useRef({ x: 0, y: 0, activeUntil: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Gyaansetu ambient canvas is unavailable.');
    const glyphCanvas = document.createElement('canvas');
    glyphCanvas.width = 42;
    glyphCanvas.height = 40;
    const glyphContext = glyphCanvas.getContext('2d', { willReadFrequently: true });
    if (!glyphContext) throw new Error('Gyaansetu glyph validation canvas is unavailable.');
    glyphContext.font = '25px system-ui, sans-serif';
    const rasterizeGlyph = (glyph) => {
      glyphContext.clearRect(0, 0, glyphCanvas.width, glyphCanvas.height);
      glyphContext.fillText(glyph, 1, 31);
      return glyphContext.getImageData(0, 0, glyphCanvas.width, glyphCanvas.height).data;
    };
    const missingGlyphs = ['\u{10FFFF}', '\uFFFF', '\u0378']
      .map(rasterizeGlyph)
      .filter((raster) => raster.some((value, index) => index % 4 === 3 && value > 0));
    const isMissingGlyph = (glyph) => {
      const raster = rasterizeGlyph(glyph);
      if (!raster.some((value, index) => index % 4 === 3 && value > 0)) return true;
      return missingGlyphs.some((missingGlyph) => raster.every((value, index) => value === missingGlyph[index]));
    };
    const availableGlyphs = GLYPHS.filter((glyph) => !isMissingGlyph(glyph));
    if (!availableGlyphs.length) throw new Error('Gyaansetu could not find any supported ambient glyphs.');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let running = false;
    let lastFrame = 0;
    let width = 0;
    let height = 0;
    let particleLimit = MOTION.COUNT_DESKTOP;
    let textCells = new Set();
    let textRefreshTimer;
    const frameTimes = [];
    let measuredFrames = 0;
    const particles = particlesRef.current;
    const textCellSize = 32;

    const refreshTextCells = () => {
      const next = new Set();
      if (!document.body) { textCells = next; return; }
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let node = walker.nextNode();
      while (node) {
        const parent = node.parentElement;
        if (node.textContent.trim() && parent && !parent.closest('script, style, canvas, [aria-hidden="true"]')) {
          const style = getComputedStyle(parent);
          if (style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0) {
            range.selectNodeContents(node);
            for (const rect of range.getClientRects()) {
              if (!rect.width || !rect.height) continue;
              const left = Math.floor((rect.left - 12) / textCellSize);
              const right = Math.floor((rect.right + 12) / textCellSize);
              const top = Math.floor((rect.top - 12) / textCellSize);
              const bottom = Math.floor((rect.bottom + 12) / textCellSize);
              for (let cellX = left; cellX <= right; cellX += 1) {
                for (let cellY = top; cellY <= bottom; cellY += 1) next.add(`${cellX}:${cellY}`);
              }
            }
          }
        }
        node = walker.nextNode();
      }
      textCells = next;
    };
    const scheduleTextRefresh = () => {
      clearTimeout(textRefreshTimer);
      textRefreshTimer = setTimeout(refreshTextCells, 80);
    };

    const makeParticle = () => {
      const comet = Math.random() > 0.88;
      const speed = MOTION.SPEED * (comet ? 2 : 1);
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        z: 0.3 + Math.random() * 0.7,
        glyph: availableGlyphs[Math.floor(Math.random() * availableGlyphs.length)],
        color: LETTER_PALETTE[Math.floor(Math.random() * LETTER_PALETTE.length)],
        opacity: 0.25 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        vx: (Math.random() - 0.5) * speed,
        vy: (Math.random() - 0.5) * speed,
        comet
      };
    };

    const resizeParticles = () => {
      while (particles.length < particleLimit) particles.push(makeParticle());
      particles.length = Math.min(particles.length, particleLimit);
    };

    const resize = () => {
      const previousWidth = width;
      const previousHeight = height;
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (previousWidth && previousHeight) {
        particles.forEach((particle) => {
          particle.x = (particle.x / previousWidth) * width;
          particle.y = (particle.y / previousHeight) * height;
        });
      }
      particleLimit = particleCountForWidth(width);
      resizeParticles();
      refreshTextCells();
      paint(0, performance.now());
    };

    const paint = (delta, timestamp) => {
      context.clearRect(0, 0, width, height);
      const pointerActive = timestamp < pointer.current.activeUntil;
      let brightParticles = 0;
      particles.forEach((particle) => {
        if (delta > 0) {
          particle.phase += delta * (0.22 + particle.z * 0.2);
          particle.x += (particle.vx + Math.sin(particle.phase) * 0.7) * delta;
          particle.y += particle.vy * delta;
          if (particle.x < -20) particle.x = width + 20;
          if (particle.x > width + 20) particle.x = -20;
          if (particle.y < -20) particle.y = height + 20;
          if (particle.y > height + 20) particle.y = -20;
        }
        let x = particle.x;
        let y = particle.y;
        if (textCells.has(`${Math.floor(x / textCellSize)}:${Math.floor(y / textCellSize)}`)) return;
        let color = particle.color;
        let opacity = particle.opacity;
        if (pointerActive) {
          const dx = x - pointer.current.x;
          const dy = y - pointer.current.y;
          const distance = Math.hypot(dx, dy);
          if (distance > 0 && distance < MOTION.REPEL_RADIUS) {
            const repel = (1 - distance / MOTION.REPEL_RADIUS) * MOTION.REPEL_FORCE * 50;
            x += (dx / distance) * repel;
            y += (dy / distance) * repel;
            if (distance < 72 && brightParticles < 8) {
              color = LETTER_PALETTE[LETTER_PALETTE.length - 1];
              opacity = 0.6;
              brightParticles += 1;
            }
          }
        }
        const alpha = Math.min(0.6, opacity + particle.z * 0.08);
        const hex = color.slice(1);
        const rgba = `rgba(${parseInt(hex.slice(0, 2), 16)},${parseInt(hex.slice(2, 4), 16)},${parseInt(hex.slice(4, 6), 16)},${alpha})`;
        if (particle.comet) {
          context.beginPath();
          context.moveTo(x - particle.vx * 2, y - particle.vy * 2);
          context.lineTo(x, y);
          context.strokeStyle = rgba;
          context.lineWidth = 0.7 + particle.z * 0.5;
          context.stroke();
        }
        context.font = `${11 + particle.z * 9}px "Noto Sans Devanagari", "Noto Sans Bengali", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans JP", Lexend, sans-serif`;
        context.fillStyle = rgba;
        context.fillText(particle.glyph, x, y);
      });
    };

    const canAnimate = () => !reduced.matches && !document.hidden;
    const tick = (timestamp) => {
      if (!running) return;
      if (!canAnimate()) {
        running = false;
        lastFrame = 0;
        paint(0, timestamp);
        return;
      }
      const previousFrame = lastFrame;
      const delta = previousFrame ? Math.min((timestamp - previousFrame) / 1000, 0.05) : 0;
      lastFrame = timestamp;
      paint(delta, timestamp);
      if (previousFrame) {
        frameTimes.push(timestamp - previousFrame);
        if (frameTimes.length > 60) frameTimes.shift();
        measuredFrames += 1;
        if (frameTimes.length === 60) {
          const averageFrameMs = frameTimes.reduce((sum, value) => sum + value, 0) / frameTimes.length;
          window.dispatchEvent(new CustomEvent('gyaansetu:motion-stats', {
            detail: { averageFrameMs, particleCount: particles.length }
          }));
          if (measuredFrames % 60 === 0) {
            console.info(`Gyaansetu ambient average frame time: ${averageFrameMs.toFixed(2)} ms`);
          }
          const minimum = width <= 640 ? 18 : 32;
          const nextLimit = reduceParticleCount(particleLimit, averageFrameMs, minimum);
          if (nextLimit < particleLimit) {
            particleLimit = nextLimit;
            resizeParticles();
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    const syncAnimation = () => {
      if (canAnimate()) {
        if (!running) {
          running = true;
          lastFrame = 0;
          frame = requestAnimationFrame(tick);
        }
      } else {
        if (running) cancelAnimationFrame(frame);
        running = false;
        lastFrame = 0;
        paint(0, performance.now());
      }
    };
    const trackPointer = (event) => {
      pointer.current = {
        x: event.clientX,
        y: event.clientY,
        activeUntil: performance.now() + (event.pointerType === 'touch' ? 1200 : 850)
      };
    };
    const onPointerLeave = (event) => {
      if (event.pointerType !== 'touch') pointer.current.activeUntil = 0;
    };
    const onVisibilityChange = () => syncAnimation();
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', trackPointer, { passive: true });
    window.addEventListener('pointerdown', trackPointer, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('scroll', scheduleTextRefresh, true);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const textObserver = new MutationObserver(scheduleTextRefresh);
    textObserver.observe(document.body, { childList: true, characterData: true, subtree: true });
    reduced.addEventListener?.('change', onVisibilityChange);
    if (!reduced.addEventListener) reduced.addListener(onVisibilityChange);
    syncAnimation();
    return () => {
      cancelAnimationFrame(frame);
      running = false;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', trackPointer);
      window.removeEventListener('pointerdown', trackPointer);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', scheduleTextRefresh, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      textObserver.disconnect();
      clearTimeout(textRefreshTimer);
      reduced.removeEventListener?.('change', onVisibilityChange);
      if (!reduced.removeEventListener) reduced.removeListener(onVisibilityChange);
    };
  }, []);

  return <canvas className="ambient-canvas" ref={canvasRef} aria-hidden="true" />;
}

export function CursorAccent() {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const move = (event) => {
      if (event.pointerType === 'touch') return;
      node.style.transform = `translate3d(${event.clientX + 7}px, ${event.clientY + 7}px, 0)`;
      node.style.opacity = '1';
    };
    const leave = () => { node.style.opacity = '0'; };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerleave', leave, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerleave', leave);
    };
  }, []);
  return <div ref={ref} className="custom-cursor" aria-hidden="true"><span /></div>;
}

export function MagneticPills() {
  const location = useLocation();
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;
    const buttons = document.querySelectorAll('.pill-button');
    const handlers = [];
    buttons.forEach((button) => {
      const move = (event) => {
        const rect = button.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width - 0.5) * 7;
        const y = ((event.clientY - rect.top) / rect.height - 0.5) * 5;
        button.style.transform = `translate(${x}px, ${y}px)`;
      };
      const reset = () => { button.style.transform = ''; };
      button.addEventListener('pointermove', move);
      button.addEventListener('pointerleave', reset);
      handlers.push(() => {
        button.removeEventListener('pointermove', move);
        button.removeEventListener('pointerleave', reset);
        reset();
      });
    });
    return () => handlers.forEach((remove) => remove());
  }, [location.pathname]);
  return null;
}

export function RevealObserver() {
  const location = useLocation();
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      document.querySelectorAll('[data-reveal]').forEach((item) => item.classList.add('revealed'));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    document.querySelectorAll('[data-reveal]').forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [location.pathname]);
  return null;
}
