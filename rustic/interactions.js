(() => {
  'use strict';

  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sheet = document.querySelector('.stamp-sheet');
  if (sheet) {
    const prints = [...sheet.querySelectorAll('button.postage')];
    const rail = document.querySelector('.album-rail');
    const paging = rail.querySelector('.album-paging');
    const all = document.getElementById('all-stamps');
    const numbers = document.getElementById('stamp-position');
    let current = 0, grid = false, drag = null, ignoreUntil = 0;
    const dot = n => String(n).padStart(2,'0');
    const stop = () => sheet.classList.remove('is-arriving');
    const wrap = n => (n + prints.length) % prints.length;

    function arrange() {
      sheet.dataset.view = grid ? 'grid' : 'fan';
      all.setAttribute('aria-pressed', String(grid));
      all.querySelector('span').textContent = grid ? '한 장씩 보기' : '모아보기';
      paging.style.visibility = grid ? 'hidden' : '';
      numbers.textContent = dot(current+1) + ' / ' + dot(prints.length);
      prints.forEach((button,i) => {
        const rank = wrap(i - current + 2) - 2;
        button.dataset.rank = String(rank);
        button.tabIndex = grid || !rank ? 0 : -1;
        button.setAttribute('aria-hidden',String(!grid && Math.abs(rank)>1));
        button.setAttribute('aria-label',!grid && rank ? (rank < 0 ? '이전 우표' : '다음 우표') : button.querySelector('img').alt+' 사진 크게 보기');
        if (!grid && rank === 0) {
          const img = button.querySelector('img');
          if (!img.srcset) img.srcset = button.dataset.full + ' 1x';
        }
      });
    }
    function turn(delta) {
      stop();
      const refocus = prints.includes(document.activeElement);
      current = wrap(current+delta);
      arrange();
      if (refocus) prints[current].focus({preventScroll:true});
    }
    rail.hidden = false;
    arrange();
    if (!motion.matches && root.dataset.design === 'letter' && !document.hidden && !location.hash &&
        performance.getEntriesByType?.('navigation')?.[0]?.type !== 'back_forward') {
      sheet.classList.add('is-arriving');
      setTimeout(stop,1140);
    }
    requestAnimationFrame(()=>requestAnimationFrame(()=>sheet.classList.add('is-live')));
    all.addEventListener('click',()=>{stop(); grid=!grid; arrange();});
    document.getElementById('back-stamp').addEventListener('click',()=>turn(-1));
    document.getElementById('forward-stamp').addEventListener('click',()=>turn(1));
    sheet.addEventListener('keydown',e=>{
      if (!grid && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();turn(e.key==='ArrowLeft' ? -1 : 1);
      }
    });
    sheet.addEventListener('click',e=>{
      const target=e.target.closest('button.postage');
      if (!target || grid) return;
      if (e.detail && performance.now() < ignoreUntil) {e.preventDefault();return;}
      const rank=Number(target.dataset.rank);
      if (rank) {e.preventDefault();turn(rank);}
    },true);
    function clearDrag() {
      drag=null;
      sheet.classList.remove('is-dragging');
      sheet.style.removeProperty('--drag');
    }
    sheet.addEventListener('pointerdown',e=>{
      if (grid || !e.isPrimary || e.button!==0 || window.visualViewport?.scale>1.01) {clearDrag();return;}
      // Only suppress the click synthesized by the preceding swipe.
      // A fresh tap can open the print even during the settling motion.
      ignoreUntil=0;
      stop();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,tracked:false};
    });
    sheet.addEventListener('pointermove',e=>{
      if (!drag || e.pointerId!==drag.id) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if (Math.abs(dx)<7 && !drag.tracked) return;
      if (Math.abs(dy)>Math.abs(dx) && !drag.tracked) {clearDrag();return;}
      if (!drag.tracked) {
        drag.tracked=true;
        sheet.setPointerCapture(e.pointerId);
        sheet.classList.add('is-dragging');
      }
      if (!motion.matches) sheet.style.setProperty('--drag', Math.max(-124,Math.min(124,dx*.75))+'px');
    });
    sheet.addEventListener('pointercancel',clearDrag);
    sheet.addEventListener('pointerup',e=>{
      if (!drag || e.pointerId!==drag.id) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if (drag.tracked || Math.abs(dx)>15) ignoreUntil=performance.now()+240;
      clearDrag();
      if (Math.abs(dx)>34 && Math.abs(dx)>Math.abs(dy)*1.3) turn(dx<0?1:-1);
    });
  }

  const week = document.querySelector('.week');
  if (week && 'IntersectionObserver' in window) {
    const dateObserver = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        week.classList.add('inked');
        dateObserver.disconnect();
      }
    }, {threshold:.6});
    dateObserver.observe(week);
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
