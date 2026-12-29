(() => {
  'use strict';
  const track = document.getElementById('music-track');
  const button = document.getElementById('music-toggle');
  const caption = button.querySelector('.music-caption');
  const toast = document.getElementById('toast');
  let timer;
  let firstStart = true;

  function update(loading = false) {
    const active = !track.paused && !track.error;
    const label = active ? '음악 끄기' : '음악 켜기';
    button.classList.toggle('is-playing', active);
    button.classList.toggle('is-loading', active && loading);
    caption.textContent = label;
    button.setAttribute('aria-label', label + ' · ' + track.title);
    button.title = track.title + ' · ' + label;
  }

  // Only the initial start can be retried on a gesture. Once playback has
  // started or the guest has used the button, leave control with the guest.
  function finishFirstStart() {
    firstStart = false;
    document.removeEventListener('click', onGesture, true);
    document.removeEventListener('touchend', onGesture, true);
  }

  function retryNotice() {
    finishFirstStart();
    track.pause();
    update();
    const message = '음악을 재생할 수 없어요. 잠시 후 다시 눌러 주세요.';
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (toast.textContent === message) toast.classList.remove('is-visible');
    }, 3500);
  }

  async function start(automatic) {
    if (track.error) track.load();
    try {
      const ready = track.play();
      update(true);
      await ready;
      if (!track.paused) finishFirstStart();
    } catch (error) {
      if (error.name !== 'AbortError' && !(automatic && error.name === 'NotAllowedError')) {
        retryNotice();
      }
    }
    update();
  }

  function onGesture(event) {
    if (!firstStart || !track.paused || document.hidden || button.contains(event.target)) return;
    start(true);
  }

  button.addEventListener('click', () => {
    finishFirstStart();
    if (track.paused) {
      start(false);
    } else {
      track.pause();
      update();
    }
  });
  track.addEventListener('playing', finishFirstStart);
  track.addEventListener('waiting', () => update(true));
  for (const event of ['playing', 'pause', 'ended']) {
    track.addEventListener(event, () => update());
  }
  track.addEventListener('error', retryNotice);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) track.pause();
    else if (firstStart && track.paused) start(true);
  });
  window.addEventListener('pagehide', () => track.pause());

  function compact() {
    button.classList.toggle('is-compact', window.scrollY > 80);
  }
  window.addEventListener('scroll', compact, { passive: true });
  window.addEventListener('pageshow', compact);
  compact();
  update();
  button.hidden = false;
  document.addEventListener('click', onGesture, { capture: true, passive: true });
  document.addEventListener('touchend', onGesture, { capture: true, passive: true });
  if (!document.hidden) start(true);
})();
