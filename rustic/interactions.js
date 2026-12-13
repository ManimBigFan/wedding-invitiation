(() => {
  'use strict';

  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sheet = document.querySelector('.stamp-sheet');

  // Let the photo load before the single flourish. The page remains immediately usable.
  if (sheet && root.dataset.stamps === 'loose') {
    const first = sheet.querySelector('.stamp-photo');
    const last = sheet.querySelector('.wedding-date');
    function stop() {
      root.removeAttribute('data-stamps');
      first.removeEventListener('load', settle);
      first.removeEventListener('error', stop);
      last.removeEventListener('animationend', stop);
      ['pointerdown','keydown','wheel','touchstart','pagehide','hashchange','scroll'].forEach(type =>
        window.removeEventListener(type, stop));
      document.removeEventListener('wedding:designchange', stop);
      document.removeEventListener('visibilitychange', stop);
      motion.removeEventListener?.('change', stop);
    }
    function settle() {
      if (root.dataset.stamps !== 'loose' || window.scrollY > 3 || motion.matches || document.hidden) {
        stop();
        return;
      }
      root.dataset.stamps = 'landing';
    }
    ['pointerdown','keydown','wheel','touchstart','pagehide','hashchange','scroll'].forEach(type =>
      window.addEventListener(type, stop, {passive:true}));
    document.addEventListener('wedding:designchange', stop);
    document.addEventListener('visibilitychange', stop);
    motion.addEventListener?.('change', stop);
    last.addEventListener('animationend', stop);
    if (first.complete) settle();
    else {
      first.addEventListener('load', settle, {once:true});
      first.addEventListener('error', stop, {once:true});
    }
  }

  // Draw the signature once when the reader reaches the invitation text.
  // All strokes are visible unless a running animation supplies a different pose.
  const signature = document.querySelector('.written-signature');
  if (signature && !motion.matches && 'IntersectionObserver' in window && typeof signature.animate === 'function') {
    const strokes = [...signature.querySelectorAll('path')];
    const animations = [];
    function finishSignature() {
      animations.splice(0).forEach(animation => animation.cancel());
    }
    let signatureObserver;
    function onSignatureVisible(entries) {
      if (!entries.some(entry => entry.isIntersecting) || root.dataset.design !== 'letter' || document.hidden) return;
      signatureObserver.disconnect();
      if (motion.matches || !strokes.length) return;

      try {
        const lengths = strokes.map(path => Math.max(1, path.getTotalLength()));
        const totalLength = lengths.reduce((sum, length) => sum + length, 0);
        let delay = 60;
        strokes.forEach((path, index) => {
          if (index && strokes[index - 1].parentElement !== path.parentElement) {
            delay += path.parentElement.dataset.syllable === '드' ? 120 : 46;
          }
          const duration = 18 + 1550 * lengths[index] / totalLength;
          const animation = path.animate([
            { strokeDasharray: '1 1', strokeDashoffset: '1', opacity: 0 },
            { strokeDasharray: '1 1', strokeDashoffset: '.97', opacity: 1, offset: .04 },
            { strokeDasharray: '1 1', strokeDashoffset: '0', opacity: 1 }
          ], { duration, delay, easing: 'ease-in-out', fill: 'backwards' });
          animations.push(animation);
          delay += duration + 12;
        });
        animations[animations.length - 1].onfinish = finishSignature;
      } catch { finishSignature(); }
    }
    try {
      signatureObserver = new IntersectionObserver(onSignatureVisible);
      signatureObserver.observe(signature);
    } catch { signatureObserver?.disconnect(); }
    document.addEventListener('wedding:designchange', finishSignature);
    document.addEventListener('visibilitychange', () => { if (document.hidden) finishSignature(); });
    window.addEventListener('pagehide', finishSignature);
    const onInkPreference = () => { if (motion.matches) finishSignature(); };
    if (motion.addEventListener) motion.addEventListener('change', onInkPreference);
    else motion.addListener?.(onInkPreference);
  }

})();
