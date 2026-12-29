(() => {
  'use strict';

  const designs = ['letter', 'photo', 'emboss'];
  const links = [...document.querySelectorAll('[data-design-link]')];
  const toast = document.getElementById('toast');
  let toastTimer;

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3500);
  }

  function applyDesign(design, scroll = false) {
    const selected = designs.includes(design) ? design : 'letter';
    document.documentElement.dataset.design = selected;
    links.forEach(link => {
      if (link.dataset.designLink === selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (scroll) window.scrollTo({ top: 0, behavior: 'instant' });
    document.dispatchEvent(new CustomEvent('wedding:designchange', { detail: selected }));
  }

  // Preserve bookmarks to the retired transition.
  if (location.hash === '#promise-story') history.replaceState(history.state, '', '#invitation');
  applyDesign(new URLSearchParams(location.search).get('design'));
  const designArchive = document.querySelector('.design-archive');
  links.forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set('design', link.dataset.designLink);
    url.hash = '';
    history.pushState(null, '', url);
    if (designArchive) designArchive.open = false;
    applyDesign(link.dataset.designLink, true);
  }));
  window.addEventListener('popstate', () => applyDesign(new URLSearchParams(location.search).get('design')));

  async function copyText(text, successMessage) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', '');
        field.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand('copy');
        field.remove();
        if (!copied) throw new Error('Copy unavailable');
      }
      showToast(successMessage);
    } catch {
      showToast('복사가 지원되지 않아 내용을 표시합니다.');
      window.prompt('아래 내용을 길게 눌러 복사해 주세요.', text);
    }
  }

  // Only add account information approved for invitation guests.
  const accounts = {
    groom: [
      {role:'신랑', name:'이기훈', bank:'토스', number:'1000-5247-2130'},
      {role:'신랑 아버지', name:'이석재', bank:'농협', number:'481102-56-046811'},
      {role:'신랑 어머니', name:'김미정', bank:'농협', number:'481102-52-118186'}
    ],
    bride: [
      {role:'신부', name:'한승미', bank:'국민', number:'96766747842'},
      {role:'신부 아버지', name:'한상호', bank:'신한', number:'1104-10-53559-8'},
      {role:'신부 어머니', name:'이홍심', bank:'농협', number:'130067-56-009517'}
    ]
  };
  for (const [side, family] of Object.entries(accounts)) {
    const list = document.getElementById(side + '-accounts');
    for (const {role, name, bank, number} of family) {
      const row = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = [role, name].filter(Boolean).join(' ');
      const info = document.createElement('span');
      const digits = number.replace(/[-\s]/g, '');
      row.append(label, info);
      if (name && bank && /^\d+$/.test(digits)) {
        info.textContent = bank + ' ' + number;
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.textContent = '복사';
        copy.setAttribute('aria-label', label.textContent + ' 계좌번호 복사');
        copy.addEventListener('click', () => copyText(digits, label.textContent + ' 계좌번호를 복사했습니다.'));
        row.append(copy);
      } else {
        info.textContent = '계좌 등록 예정';
      }
      list.append(row);
    }
  }

  document.getElementById('copy-address').addEventListener('click', () => {
    copyText(document.getElementById('venue-address').textContent.trim(), '예식장 주소를 복사했습니다.');
  });

  document.getElementById('share-invitation').addEventListener('click', async () => {
    const url = new URL(location.href);
    url.hash = '';
    url.searchParams.delete('motion');
    url.searchParams.delete('view');
    url.searchParams.delete('album');
    url.searchParams.delete('photo');
    const data = { title: '이기훈 · 한승미의 결혼식에 초대합니다', text: '2027년 3월 28일 일요일 오전 11시 30분 · 더채플앳청담', url: url.href };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    await copyText(url.href, '청첩장 링크를 복사했습니다.');
  });

  const weddingDate = new Date('2027-03-28T11:30:00+09:00');
  const countdown = document.getElementById('countdown');
  function updateCountdown() {
    const now = new Date();
    const weddingDay = Date.UTC(2027, 2, 28);
    const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const getPart = type => Number(localDate.find(part => part.type === type).value);
    const today = Date.UTC(getPart('year'), getPart('month') - 1, getPart('day'));
    const days = Math.round((weddingDay - today) / 86400000);
    if (days > 0) countdown.innerHTML = `결혼식까지 <strong>${days}</strong>일`;
    else if (days === 0) countdown.textContent = '오늘, 저희 결혼합니다.';
    else countdown.textContent = '함께해 주셔서 감사합니다.';
  }
  updateCountdown();
  setInterval(updateCountdown, 60000);

  function icsDate(date) {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  }
  function foldCalendarLine(line) {
    const encoder = new TextEncoder();
    let result = '', width = 0;
    for (const character of line) {
      const length = encoder.encode(character).length;
      if (width + length > 75) { result += '\r\n '; width = 1; }
      result += character;
      width += length;
    }
    return result;
  }
  document.getElementById('save-calendar').addEventListener('click', () => {
    const calendar = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gihun and Seungmi//Wedding Invitation//KO', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT', 'UID:gihun-seungmi-20270328@wedding-invitation', `DTSTAMP:${icsDate(new Date())}`,
      `DTSTART:${icsDate(weddingDate)}`,
      'SUMMARY:이기훈 · 한승미 결혼식', 'LOCATION:더채플앳청담 6층 채플홀 - 서울특별시 강남구 선릉로 757',
      'DESCRIPTION:2027년 3월 28일 일요일 오전 11시 30분\\n더채플앳청담 6층 채플홀', 'END:VEVENT', 'END:VCALENDAR', ''
    ].map(foldCalendarLine).join('\r\n');
    const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'gihun-seungmi-wedding.ics';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    showToast('일정 파일을 열어 캘린더에 추가해 주세요.');
  });

  const dialog = document.getElementById('photo-dialog');
  const album = [...document.querySelectorAll('.stamp-sheet .postage[data-full]')];
  const stage = dialog.querySelector('.album-stage');
  const counter = document.getElementById('photo-number');
  const closePhoto = document.getElementById('close-photo');
  const ordinal = n => String(n).padStart(2, '0');
  let photoOpener;
  let previousOverflow;
  let currentPhoto = 0;
  const track = stage.querySelector('.album-track');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const carousel = document.querySelector('.stamp-carousel');
  // iOS may treat programmatically restored focus as keyboard focus.
  document.addEventListener('pointerdown', () => carousel.classList.remove('keyboard-nav'), true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Tab') carousel.classList.add('keyboard-nav');
  }, true);
  let animation;
  let swipe;


  const wrap = index => (index + album.length) % album.length;
  const translate = fraction => 'translate3d(' + (fraction * 100) + '%,0,0)';

  function makeSlide(index) {
    const photo = album[wrap(index)];
    const slide = document.createElement('div');
    slide.className = 'album-slide';
    slide.classList.toggle('night-crop', photo.classList.contains('lights'));
    const image = new Image();
    image.alt = photo.querySelector('img').alt;
    image.draggable = false;
    image.src = photo.dataset.full;
    slide.append(image);
    return slide;
  }

  function updatePosition() {
    counter.textContent = ordinal(currentPhoto + 1) + ' / ' + ordinal(album.length);
    [...track.children].forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== 1)));
  }

  // Rotate only the off-screen slide. The two visible images stay in the DOM
  // and move together, including across the boundary between 17 and 1.
  function settle(step, offset = 0) {
    swipe = null;
    animation?.cancel();
    currentPhoto = wrap(currentPhoto + step);
    if (step > 0) {
      track.firstElementChild.remove();
      track.append(makeSlide(currentPhoto + 1));
    } else if (step < 0) {
      track.lastElementChild.remove();
      track.prepend(makeSlide(currentPhoto - 1));
    }
    if (step) updatePosition();
    const remaining = offset + step;
    track.style.transform = translate(0);
    if (!reducedMotion.matches && Math.abs(remaining) > .001) {
      animation = track.animate([{transform: translate(remaining)}, {transform: translate(0)}], {
        duration: 140 + 170 * Math.abs(remaining), easing: 'cubic-bezier(.2,.72,.25,1)'
      });
    }
  }

  document.querySelectorAll('[data-open-photo]').forEach(opener => {
    opener.addEventListener('click', event => {
      if (event.defaultPrevented || dialog.open) return;
      const index = album.findIndex(button => button === opener || button.dataset.full === opener.dataset.full);
      if (index < 0 || typeof dialog.showModal !== 'function') {
        window.open(opener.dataset.full, '_blank', 'noopener');
        return;
      }
      photoOpener = opener;
      previousOverflow = document.body.style.overflow;
      currentPhoto = index;
      track.replaceChildren(makeSlide(index - 1), makeSlide(index), makeSlide(index + 1));
      updatePosition();
      dialog.showModal();
      document.body.style.overflow = 'hidden';
      closePhoto.focus({ preventScroll: true });
    });
  });

  document.getElementById('prev-photo').addEventListener('click', () => settle(-1));
  document.getElementById('next-photo').addEventListener('click', () => settle(1));
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    settle(event.key === 'ArrowRight' ? 1 : -1);
  });

  // Keep zoom controls local to the full-screen viewer, including iOS gestures.
  const blockZoom = e => {
    if (e.touches && e.touches.length < 2) return;
    cancelDrag();
    if (e.cancelable) e.preventDefault();
  };
  for (const type of ['gesturestart','gesturechange','touchstart','touchmove','dblclick']) {
    dialog.addEventListener(type, blockZoom, {passive:false});
  }
  dialog.addEventListener('wheel', e => { if (e.ctrlKey) blockZoom(e); }, {passive:false});
  const zoomed = () => window.visualViewport?.scale > 1.01;
  function cancelDrag() {
    if (swipe) settle(0, swipe.offset);
  }

  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || zoomed()) return;
    const {width, left} = track.parentElement.getBoundingClientRect();
    // A second swipe can pick up the track before the first one has settled.
    const start = (track.getBoundingClientRect().left - left) / width + 1;
    animation?.cancel();
    track.style.transform = translate(start);
    swipe = { id:event.pointerId, x:event.clientX, y:event.clientY,
      time:event.timeStamp, width, start, offset:start };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    if (!swipe.horizontal) {
      if (Math.abs(dx) < 3 || Math.abs(dx) <= Math.abs(event.clientY - swipe.y)) return;
      swipe.horizontal = true;
    }
    swipe.offset = Math.max(-1, Math.min(1, swipe.start + dx / swipe.width));
    track.style.transform = translate(swipe.offset);
  });
  stage.addEventListener('pointerup', event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const distance = Math.abs(dx);
    const flick = distance > 12 && distance / Math.max(1,event.timeStamp - swipe.time) > .35;
    const horizontal = swipe.horizontal || distance > Math.abs(event.clientY - swipe.y);
    const change = !zoomed() && horizontal && (distance >= Math.min(64,swipe.width * .15) || flick);
    settle(change ? -Math.sign(dx) : 0, swipe.offset);
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    stage.addEventListener(type, e => { if (swipe?.id === e.pointerId) cancelDrag(); });
  }

  closePhoto.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    swipe = null;
    animation?.cancel();
    track.style.transform = '';
    track.replaceChildren();
    document.body.style.overflow = previousOverflow;
    if (photoOpener?.closest('.stamp-carousel[data-mode=single]')) {
      const cell = album[currentPhoto].closest('.stamp-cell');
      cell.dispatchEvent(new CustomEvent('album:return',{bubbles:true,detail:currentPhoto}));
      photoOpener = cell;
    }
    photoOpener?.focus({ preventScroll: true });
  });

  // Direct links use the same carousel position and viewer as a manual tap.
  const query = new URLSearchParams(location.search);
  const requested = Number(query.get('photo'));
  if (query.get('view') === 'our-moment' && Number.isInteger(requested) &&
      requested >= 1 && requested <= album.length && typeof dialog.showModal === 'function') {
    const cell = album[requested - 1].closest('.stamp-cell');
    cell.dispatchEvent(new CustomEvent('album:return', {bubbles:true, detail:requested - 1}));
    cell.click();
  }
})();
