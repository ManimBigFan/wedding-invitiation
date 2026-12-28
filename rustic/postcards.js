(() => {
  'use strict';
  const query = new URLSearchParams(location.search);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const smooth = n => n*n*(3-2*n);

  function invitation() {
    const section = document.getElementById('invitation');
    const scene = section.querySelector('.letter-scene');
    const letter = scene.querySelector('.love-letter');
    let demo = query.get('motion') === 'letter';
    let frame = 0, ready = false, start = null, last = -1;
    const font = document.fonts?.load('24px "Spring Letter"', '결혼합니다');
    font?.then(result => {
      if (!result.length) scene.classList.add('font-fallback');
    }).catch(() => scene.classList.add('font-fallback'));

    function render(now) {
      frame = 0;
      const top = section.getBoundingClientRect().top;
      const view = document.documentElement.clientHeight || innerHeight;
      let progress = clamp((.68 - top / view) / .60);
      if (demo && !motion.matches) {
        progress = 0;
        if (ready) {
          if (start === null) start = now;
          progress = clamp((now-start-320)/1550);
          if (progress === 1) demo = false;
          else invalidate();
        }
      }
      // Scrolling into the lower half of the note must never hide its closing.
      if (motion.matches || letter.matches(':focus-within')) progress = 1;
      if (progress === last) return;
      last = progress;
      scene.style.setProperty('--inside', (1 - smooth(progress)).toFixed(4));
    }
    function invalidate() {
      if (!frame) frame = requestAnimationFrame(render);
    }
    if (demo) {
      const stop = () => { demo = false; invalidate(); };
      for (const event of ['wheel','pointerdown','keydown','touchstart']) {
        window.addEventListener(event, stop, {passive:true,once:true});
      }
      Promise.allSettled([font, ...Array.from(scene.querySelectorAll('img'), image => image.decode?.())]).then(() => {
        ready = true;
        invalidate();
      });
      setTimeout(stop, 4500);
    }
    for (const event of ['scroll','resize','pageshow']) window.addEventListener(event, invalidate, {passive:true});
    document.addEventListener('wedding:designchange', invalidate);
    motion.addEventListener?.('change', invalidate);
    render(performance.now());
  }

  // Observe the stationary wrappers. Re-arm only after scrolling the whole
  // card below the viewport, so scrolling back up never hides the text.
  function unfoldStory() {
    if (!('IntersectionObserver' in window)) return;
    const chapters = document.querySelectorAll('.story-page');
    // Lift each card after its top edge has entered the viewport.
    const threshold = .26;
    const observer = new IntersectionObserver(entries => {
      let stagger = 0;
      for (const entry of entries) {
        const page = entry.target;
        const bounds = entry.boundingClientRect;
        if (!entry.isIntersecting) {
          page.classList.remove('approaching');
          if (bounds.top >= (entry.rootBounds?.bottom ?? window.innerHeight)) {
            page.classList.remove('rising');
          }
          continue;
        }
        if (page.classList.contains('rising')) continue;
        if (bounds.top <= 0) {
          page.classList.remove('approaching');
          continue;
        }
        const height = entry.rootBounds?.height ?? window.innerHeight;
        if (entry.intersectionRatio < threshold && height > bounds.height * threshold) {
          page.classList.add('approaching');
          continue;
        }
        page.style.setProperty('--start', stagger + 'ms');
        page.classList.remove('approaching');
        page.classList.add('rising');
        stagger += 280;
      }
    }, {threshold:[0, threshold]});
    function watch() {
      observer.disconnect();
      chapters.forEach(page => {
        page.classList.remove('approaching','rising');
        if (!motion.matches) observer.observe(page);
      });
    }
    motion.addEventListener?.('change', watch);
    watch();
  }

  function animatePortraits() {
    const pair = document.querySelector('.portrait-pair');
    if (!pair) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'portrait-toggle';
    pair.append(toggle);

    let paused = false;
    toggle.addEventListener('click', () => {
      paused = !paused;
      update();
    });
    let visible = !('IntersectionObserver' in window);
    function update() {
      pair.classList.toggle('is-bouncing', visible && !paused && !motion.matches);
      toggle.setAttribute('aria-label', paused ? '어린 시절 사진 다시 움직이기' : '어린 시절 사진 움직임 멈추기');
    }
    update();
    motion.addEventListener?.('change', update);
    if ('IntersectionObserver' in window) {
      // Start with the card reveal and reset only once the pair leaves the screen.
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) visible = false;
          else if (entry.intersectionRatio >= .4) visible = true;
        }
        update();
      }, {threshold:[0, .4]});
      observer.observe(pair);
    }
  }

  // Optional lettering proof, without changing the default invitation.
  if (query.get('heading') === 'moments') {
    const heading = document.querySelector('#moments-title img');
    if (heading) {
      heading.src = 'art/our-moments.svg';
      heading.width = 583;
      heading.alt = 'Our Moments';
    }
  }

  // Only the photo album uses horizontal gestures.
  function paperCarousel(album) {
    const sheet = album.querySelector('.stamp-sheet');
    const cells = [...sheet.querySelectorAll('.stamp-cell')];
    const views = album.querySelector('.album-views');
    const modes = [...album.querySelectorAll('.album-views button')];
    const isSingle = () => album.dataset.mode === 'single';
    const controls = album.querySelector('.stamp-controls');
    const number = controls.querySelector('b');
    const count = cells.length;
    controls.querySelector('.stamp-total').textContent = String(count).padStart(2,'0');
    const mod = n => ((n%count)+count)%count;
    const distance = n => mod(n + count/2) - count/2;
    const baseAngles = [-1.2, 1.15, -.8, 1.25, -1.1];
    let current = 0, at = 0, frame = 0, gesture = null, suppress = 0;

    function draw(position) {
      at = position;
      cells.forEach((cell, i) => {
        const d = distance(i-position);
        const far = Math.abs(d);
        const side = Math.min(1, far);
        const angle = baseAngles[i % baseAngles.length]*(1-side) + Math.sign(d)*side*4.7;
        const offset = 108.31*d;
        const scale = 1 - side*.055;
        cell.style.transform = 'translate('+offset+'%,'+side*3+'%) rotate('+angle+'deg) scale('+scale+')';
        cell.style.zIndex = String(Math.round(25-10*far));
        cell.style.opacity = String(clamp(2.1-far));
        cell.style.pointerEvents = far > 1.45 ? 'none' : '';
      });
    }
    function select(index, immediate = false) {
      cancelAnimationFrame(frame);
      if (!isSingle()) return;
      current = mod(index);
      const target = at + distance(current-at);
      const start = at;
      cells.forEach((cell, i) => {
        cell.classList.toggle('current',i === current);
        cell.tabIndex = i === current ? 0 : -1;
        cell.setAttribute('aria-hidden',String(i !== current));
      });
      number.textContent = String(current+1).padStart(2,'0');
      if (immediate || motion.matches || Math.abs(start-target) < .001) {
        draw(current);
        return;
      }
      const begin = performance.now();
      const duration = Math.min(335, 165 + 135*Math.abs(target-start));
      function step(now) {
        const t = clamp((now-begin)/duration);
        if (t === 1 || motion.matches) { draw(current); return; }
        draw(start+(target-start)*(1-Math.pow(1-t,3.25)));
        frame = requestAnimationFrame(step);
      }
      frame = requestAnimationFrame(step);
    }
    function setMode(mode, animate = true) {
      if (album.dataset.mode === mode) return;
      const spread = mode === 'all';
      cancelAnimationFrame(frame);
      gesture = null;
      sheet.classList.remove('dragging');
      controls.hidden = spread;
      modes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
      album.dataset.mode = mode;
      album.setAttribute('aria-roledescription',spread ? '사진 모음' : '캐러셀');
      if (spread) {
        cells.forEach(cell => {
          cell.removeAttribute('style');
          cell.tabIndex = 0;
          cell.removeAttribute('aria-hidden');
          cell.classList.remove('current');
        });
      } else {
        select(current, true);
      }
      if (animate && !motion.matches) album.classList.add('switched');
    }
    album.classList.add('ready');
    cells.forEach(cell => {
      cell.dataset.openPhoto = '';
      cell.dataset.full = cell.querySelector('[data-full]').dataset.full;
      cell.setAttribute('role','button');
      cell.setAttribute('aria-haspopup','dialog');
      cell.setAttribute('aria-label',cell.querySelector('img').alt+' 크게 보기');
      cell.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cell.click(); }
      });
    });
    sheet.addEventListener('album:return', e => select(e.detail,true));
    views.hidden = false;
    modes.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
    sheet.addEventListener('animationend', e => {
      if (e.animationName === 'lay-out') album.classList.remove('switched');
    });
    setMode(query.get('album') === 'all' ? 'all' : 'single', false);
    controls.querySelector('.stamp-prev').addEventListener('click', () => select(current-1));
    controls.querySelector('.stamp-next').addEventListener('click', () => select(current+1));
    album.addEventListener('keydown', event => {
      if (!isSingle() || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        select(current+(event.key === 'ArrowRight' ? 1 : -1));
      }
    });

    // Mobile touchmove must claim horizontal motion before page scrolling
    // cancels the pointer stream. A touch stays bound to its original target.
    const touchEvents = 'ontouchstart' in window || typeof window.TouchEvent === 'function';
    let lastSwipe = -Infinity;
    const zoomed = () => window.visualViewport?.scale > 1.01;
    function abortDrag() {
      const moving = gesture?.horizontal;
      gesture = null;
      sheet.classList.remove('dragging');
      if (moving) select(current);
    }
    function startDrag(event) {
      if (!isSingle()) return;
      if (!event.isPrimary || zoomed()) { abortDrag(); return; }
      if (event.button !== 0) return;
      suppress = 0;
      gesture = {
        id:event.pointerId, slope:event.pointerType==='touch' ? (performance.now()-lastSwipe<580 ? 2.1 : 1.55) : 1, x:event.clientX, y:event.clientY, horizontal:false,
        start:event.timeStamp, lastX:event.clientX, lastTime:event.timeStamp,
        width:sheet.clientWidth*.704
      };
    }
    function moveDrag(event) {
      const drag = gesture;
      if (!drag || event.pointerId !== drag.id) return;
      if (zoomed()) { abortDrag(); return; }
      const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
      if (!drag.horizontal) {
        if (Math.abs(dy)>Math.abs(dx)*drag.slope) {
          if (Math.abs(dy)>=9) gesture=null;
          return;
        }
        if (!dx) return;
        if (event.cancelable) event.preventDefault();
        if (Math.abs(dx)<3) return;
        cancelAnimationFrame(frame);
        drag.horizontal = true;
        drag.origin = at;
        if (event.pointerType==='mouse' && sheet.hasPointerCapture?.(drag.id)===false) {
          sheet.setPointerCapture(drag.id);
        }
        sheet.classList.add('dragging');
      } else if (event.cancelable) event.preventDefault();
      if (event.timeStamp-drag.lastTime > 65) {
        drag.previousX=drag.lastX;
        drag.previousTime=drag.lastTime;
        drag.lastX=event.clientX;
        drag.lastTime=event.timeStamp;
      }
      if (!motion.matches) draw(drag.origin-Math.max(-1, Math.min(1, dx/drag.width)));
    }
    function finishDrag(event) {
      const drag = gesture;
      if (!drag || gesture.id !== event.pointerId) return;
      gesture = null;
      sheet.classList.remove('dragging');
      const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
      // A quick flick can deliver down and up without a move in between.
      if (!drag.horizontal && (Math.abs(dx)<10 || Math.abs(dx)*drag.slope<Math.abs(dy))) return;
      suppress = performance.now()+320;
      const dt = Math.max(1,event.timeStamp-(drag.previousTime ?? drag.start));
      const speed = (event.clientX-(drag.previousX ?? drag.x))/dt;
      const flick = Math.abs(dx)>=10 && (event.timeStamp-drag.start<190 || speed*Math.sign(dx)>.28);
      const far = Math.abs(dx)>=Math.max(16, Math.min(26,drag.width*.08));
      const change = !zoomed() && (flick || far);
      if (change && event.pointerType==='touch') lastSwipe=performance.now();
      select(current-(change ? Math.sign(dx) : 0));
    }
    // Use a single input stream per finger. A browser may send pointercancel
    // before touchend, even while our touch listener is handling the drag.
    const pointer = fn => e => {
      if (!touchEvents || e.pointerType!=='touch') fn(e);
    };
    sheet.addEventListener('pointerdown',pointer(startDrag));
    sheet.addEventListener('pointermove',pointer(moveDrag));
    sheet.addEventListener('pointerup',pointer(finishDrag));
    if (touchEvents) {
      const finger = (fn, ending=false) => e => {
        if (!isSingle()) return;
        if (e.touches.length !== (ending ? 0 : 1) || zoomed()) { abortDrag(); return; }
        const point = ending ? e.changedTouches[0] : e.touches[0];
        if (!point) return;
        fn({
          pointerType:'touch', pointerId:'finger-'+point.identifier, isPrimary:true, button:0,
          clientX:point.clientX, clientY:point.clientY, timeStamp:e.timeStamp,
          cancelable:e.cancelable, preventDefault:()=>e.preventDefault()
        });
      };
      sheet.addEventListener('touchstart',finger(startDrag),{passive:true});
      sheet.addEventListener('touchmove',finger(moveDrag),{passive:false});
      sheet.addEventListener('touchend',finger(finishDrag,true),{passive:true});
      sheet.addEventListener('touchcancel',abortDrag,{passive:true});
    }
    sheet.addEventListener('pointercancel', event => {
      if (gesture?.id===event.pointerId) abortDrag();
    });
    sheet.addEventListener('lostpointercapture', event => {
      if (event.target===sheet && gesture?.id===event.pointerId) abortDrag();
    });
    window.addEventListener('blur',abortDrag);
    sheet.addEventListener('click', event => {
      if (!isSingle()) return;
      const index = cells.indexOf(event.target.closest('.stamp-cell'));
      if (index < 0) return;
      if (event.detail && performance.now() < suppress) { event.preventDefault(); return; }
      if (index !== current) { event.preventDefault(); select(index); }
    }, true);
    let horizontal = 0, last = 0, locked = false;
    sheet.addEventListener('wheel', event => {
      if (!isSingle() || event.ctrlKey || zoomed() || Math.abs(event.deltaX) <= Math.abs(event.deltaY)*1.25) return;
      event.preventDefault();
      const now = performance.now();
      if (now-last > 160) { horizontal = 0; locked = false; }
      last = now;
      horizontal += event.deltaX * (event.deltaMode === 1 ? 16 : 1);
      if (!locked && Math.abs(horizontal)>24) {
        locked = true;
        select(current+Math.sign(horizontal));
      }
    }, {passive:false});
  }

  // Optional fold-out layout. Leave the square cards and gallery untouched by default.
  function showNotes() {
    const pages = document.getElementById('story-pages');
    pages.classList.add('story-notes');
    const pagesList = pages.querySelectorAll('.story-card');
    const prints = [
      ['photos/groom.jpeg','넥타이에 손을 얹은 지금의 기훈'],
      ['photos/sunlight.jpeg','정원에서 기훈을 바라보며 웃는 승미']
    ];
    for (const [index,card] of pagesList.entries()) {
      const paper = card.querySelector('.story-heading');
      const figure = card.querySelector('figure');
      paper.append(card.querySelector('.story-copy'));
      const stack = document.createElement('div');
      stack.className = 'note-photos';
      stack.append(figure);
      if (prints[index]) {
        const extra = document.createElement('figure');
        extra.className = 'story-print note-extra';
        const photo = document.createElement('img');
        [photo.src, photo.alt] = prints[index];
        photo.draggable = false;
        extra.append(photo);
        stack.append(extra);
      }
      card.append(stack);
    }
  }

  // Older envelope preview links remain available for comparison.
  const showLetter = query.get('motion') === 'letter' || query.has('fold');
  if (showLetter) {
    const section = document.getElementById('invitation');
    section.classList.remove('story-section','story-scraps');
    section.setAttribute('aria-labelledby', 'invitation-title');
    section.replaceChildren(document.getElementById('envelope-study').content.cloneNode(true));
  } else {
    const layout = query.get('story');
    if (layout === 'notes' || layout === 'cards') {
      document.getElementById('invitation').classList.remove('story-scraps');
      const study = document.getElementById('story-card-study');
      document.getElementById('story-pages').replaceChildren(study.content.cloneNode(true));
      if (layout === 'notes') showNotes();
    }
    unfoldStory();
    animatePortraits();
  }
  // Order links affect this visit only. Reject partial or duplicate lists.
  const sequence = query.get('sequence')?.split('.');
  if (sequence) {
    const sheet = document.getElementById('album-prints');
    const originals = [...sheet.querySelectorAll('.stamp-cell')];
    const byName = new Map(originals.map(cell => [
      cell.querySelector('[data-full]').dataset.full.split('/').pop().split('.')[0],cell
    ]));
    if (sequence.length === originals.length && new Set(sequence).size === originals.length && sequence.every(key => byName.has(key))) {
      sheet.append(...sequence.map(key => byName.get(key)));
    }
  }
  paperCarousel(document.querySelector('.stamp-carousel'));
  // The downloaded map is 1300 × 936. Keep its source image and the two
  // markers together throughout magnification. Ordinary scroll stays native.
  function venueMap() {
    const link = document.querySelector('.venue-map-open');
    const map = link.querySelector('.map-sheet');
    const buttons = document.querySelector('.map-scales');
    const [plus, minus] = buttons.querySelectorAll('button');
    const scales = [.83,1,1.43,2];
    let index = 1, cx = 890, cy = 611;
    let dragging, suppress = 0;
    const cap = (n, low, high) => Math.min(high, Math.max(low,n));

    function draw() {
      const s = scales[index], w = 640/s, h = 508/s;
      cx = cap(cx, w/2, 1300-w/2);
      cy = cap(cy, h/2, 936-h/2);
      map.style.left = (50 - cx/w*100)+'%';
      map.style.top = (50 - cy/h*100)+'%';
      map.style.width = (1300/w*100)+'%';
      link.classList.toggle('magnified', index > 1);
      minus.disabled = index === 0;
      plus.disabled = index === scales.length-1;
    }
    function scale(delta) {
      index = cap(index+delta, 0, scales.length-1);
      // First magnification follows the venue, not the middle of the road.
      cx = [890,890,873,851][index];
      cy = [611,611,522,490][index];
      link.classList.add('zooming');
      draw();
    }
    buttons.hidden = false;
    plus.addEventListener('click', () => scale(1));
    minus.addEventListener('click', () => scale(-1));
    link.addEventListener('keydown', event => {
      if (event.key === 'Escape' && index !== 1) { scale(1-index); return; }
      if (index <= 1 || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      cx += event.key === 'ArrowLeft' ? -36 : event.key === 'ArrowRight' ? 36 : 0;
      cy += event.key === 'ArrowUp' ? -36 : event.key === 'ArrowDown' ? 36 : 0;
      draw();
    });
    link.addEventListener('pointerdown', event => {
      suppress = 0;
      if (index <= 1 || !event.isPrimary || event.button !== 0 || window.visualViewport?.scale>1.01) return;
      link.classList.remove('zooming');
      dragging = {id:event.pointerId, x:event.clientX, y:event.clientY, cx, cy, unit:640/(scales[index]*link.clientWidth)};
      link.setPointerCapture(event.pointerId);
    });
    link.addEventListener('pointermove', event => {
      if (!dragging || dragging.id !== event.pointerId) return;
      const dx = event.clientX-dragging.x, dy = event.clientY-dragging.y;
      if (Math.hypot(dx,dy) < 5 && !dragging.moved) return;
      dragging.moved = true;
      link.classList.add('panning');
      cx = dragging.cx - dx*dragging.unit;
      cy = dragging.cy - dy*dragging.unit;
      draw();
    });
    function release(event) {
      if (dragging?.id !== event.pointerId) return;
      if (dragging.moved) suppress = performance.now()+450;
      dragging = null;
      link.classList.remove('panning');
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) link.addEventListener(type,release);
    link.addEventListener('click', event => {
      if (event.detail && performance.now()<suppress) event.preventDefault();
    });
    draw();
  }
  venueMap();
  // Query parameters also survive a sign-in redirect which may omit the fragment.
  const view = query.get('motion') === 'letter' || query.get('view') === 'story' ? 'invitation' : query.get('view');
  if (['invitation','our-moment','location','ceremony','wedding-snap','accounts'].includes(view) && (!location.hash || location.hash === '#'+view)) {
    const chapter = Number(query.get('chapter'));
    const page = view === 'invitation' && !showLetter && Number.isInteger(chapter) && chapter > 1
      ? document.querySelectorAll('.story-page')[chapter-1] : null;
    (page || document.getElementById(view)).scrollIntoView({behavior:'instant',block:'start'});
  }
  if (showLetter) invitation();
})();
