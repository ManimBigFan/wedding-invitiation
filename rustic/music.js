(() => {
  'use strict';
  const track = document.getElementById('music-track');
  const button = document.getElementById('music-toggle');
  const caption = button.querySelector('.music-caption');
  const toast = document.getElementById('toast');
  let timer;

  function update(loading = false) {
    const active = !track.paused && !track.error;
    const label = active ? '일시정지' : track.currentTime > 0 ? '이어듣기' : '음악 듣기';
    button.classList.toggle('is-playing', active);
    button.classList.toggle('is-loading', active && loading);
    caption.textContent = active && loading ? '불러오는 중' : label;
    const action = active ? '음악 일시정지' : label;
    button.setAttribute('aria-label', action + ' · 다섯 번째 봄');
    button.title = '다섯 번째 봄 · ' + action;
  }

  function retryNotice() {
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

  button.addEventListener('click', async () => {
    if (!track.paused) {
      track.pause();
      update();
      return;
    }
    if (track.error) track.load();
    try {
      await track.play();
    } catch (error) {
      if (error.name !== 'AbortError') retryNotice();
    }
  });
  track.addEventListener('waiting', () => update(true));
  for (const event of ['playing', 'pause', 'ended']) {
    track.addEventListener(event, () => update());
  }
  track.addEventListener('error', retryNotice);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) track.pause();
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
})();
