// Invitation proof only. The choice lives in this preview URL, never in guest settings.
(() => {
  const labels = ['번갈아 통통', '같이 폴짝', '좌우 살랑', '머리 콩'];
  function preview() {
    const story = document.querySelector('#invitation.story-scraps');
    const original = story?.querySelector('.portrait-pair');
    if (!original) return;
    const initial = new URL(location.href).searchParams.get('motion');
    let current = initial === 'compare' ? '1' : initial;
    // Each small print needs independent SVG clipping paths and face masks.
    function sample(num) {
      const pair = document.createElement('span');
      pair.className = 'portrait-pair is-bouncing';
      pair.dataset.move = num;
      pair.setAttribute('aria-hidden', 'true');
      for (const part of original.querySelectorAll('.portrait-print,.scrap-heart')) {
        pair.append(part.cloneNode(true));
      }
      for (const def of pair.querySelectorAll('[id]')) {
        const id = def.id;
        def.id = 'move-' + num + '-' + id;
        for (const attr of ['href','clip-path','mask','fill']) {
          const old = attr === 'href' ? '#' + id : 'url(#' + id + ')';
          for (const node of pair.querySelectorAll('[' + attr + '="' + old + '"]')) {
            node.setAttribute(attr, old.replace('#' + id, '#' + def.id));
          }
        }
      }
      return pair;
    }

    const bar = document.createElement('div');
    bar.className = 'motion-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '어린 시절 사진 모션 고르기');
    const sheet = document.createElement('dialog');
    sheet.className = 'motion-sheet story-scraps';
    sheet.setAttribute('aria-labelledby', 'motion-title');
    sheet.innerHTML = `
      <header>
        <button class="motion-play" type="button" aria-label="전체 멈추기">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>
        </button>
        <h2 id="motion-title" lang="en"></h2>
        <button type="button" class="motion-close" aria-label="비교 닫기" autofocus>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>
        </button>
      </header>
      <p class="motion-hint">사진을 누르면 청첩장에서 크게 볼 수 있어요.</p>
      <p class="motion-reduced">기기에서 동작 줄이기를 끄면 움직임을 볼 수 있어요.</p>
      <div class="motion-grid"></div>`;
    sheet.querySelector('#motion-title').append(story.querySelector('#story-title img').cloneNode(true));
    const grid = sheet.querySelector('.motion-grid');
    const play = sheet.querySelector('.motion-play');
    play.onclick = () => {
      const paused = sheet.classList.toggle('is-paused');
      play.setAttribute('aria-label', paused ? '전체 재생' : '전체 멈추기');
      play.querySelector('path').setAttribute('d', paused ? 'M6 4l13 8-13 8Z' : 'M9 5v14M15 5v14');
    };
    function updateUrl(value) {
      const url = new URL(location.href);
      url.searchParams.set('motion', value);
      url.searchParams.set('view', 'story');
      url.hash = 'invitation';
      history.replaceState(history.state, '', url);
    }
    function choose(num) {
      current = num;
      original.dataset.move = num;
      for (const button of bar.querySelectorAll('[data-number]')) {
        button.setAttribute('aria-pressed', String(button.dataset.number === num));
      }
      if (sheet.open) sheet.close();
      // Resume if a previous option was stopped by tapping the portraits.
      if (original.querySelector('.portrait-toggle')?.getAttribute('aria-label') === '어린 시절 사진 다시 움직이기') {
        original.querySelector('.portrait-toggle').click();
      }
      story.scrollIntoView({behavior:'instant',block:'start'});
      updateUrl(num);
    }
    labels.forEach((label, i) => {
      const num = String(i + 1);
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'motion-choice';
      item.innerHTML = '<span class="motion-name"><b>0' + num + '</b>' + label + '</span>';
      item.prepend(sample(num));
      const small = document.createElement('button');
      small.type = 'button';
      small.textContent = num;
      small.dataset.number = num;
      small.setAttribute('aria-label', num + '번 ' + label);
      small.title = label;
      item.onclick = small.onclick = () => choose(num);
      grid.append(item);
      bar.append(small);
    });
    const compare = document.createElement('button');
    compare.type = 'button';
    compare.textContent = '모아보기';
    compare.setAttribute('aria-label','모션 모아보기');
    compare.setAttribute('aria-haspopup','dialog');
    compare.onclick = () => {
      updateUrl('compare');
      document.documentElement.classList.add('comparing-motion');
      sheet.showModal();
    };
    sheet.querySelector('.motion-close').onclick = () => sheet.close();
    sheet.onclose = () => {
      document.documentElement.classList.remove('comparing-motion');
      updateUrl(current);
    };
    bar.append(compare);
    document.body.append(bar,sheet);
    choose(current);
    if (initial === 'compare') compare.click();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',preview,{once:true});
  else preview();
})();
