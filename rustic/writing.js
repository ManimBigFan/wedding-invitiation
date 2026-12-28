// Opt-in type proof. The regular invitation never loads this script or these fonts.
(() => {
  const choices = ['연지체', '몽돌', '다행체', '예쁜 민경체'];
  function preview() {
    const story = document.querySelector('#invitation.story-scraps');
    if (!story) return;
    const url = new URL(location.href);
    const initial = url.searchParams.get('writing');
    const toolbar = document.createElement('div');
    toolbar.className = 'writing-bar';
    toolbar.setAttribute('role', 'group');
    toolbar.setAttribute('aria-label', '편지 글씨 미리보기');
    const sheet = document.createElement('dialog');
    sheet.className = 'writing-sheet';
    sheet.setAttribute('aria-labelledby', 'writing-title');
    sheet.innerHTML = `
      <header>
        <h2 id="writing-title">편지 글씨 고르기</h2>
        <button type="button" aria-label="닫기" autofocus>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
        </button>
      </header>
      <p>마음에 드는 글씨를 누르면 편지에서 볼 수 있어요.</p>
      <div class="writing-list"></div>`;
    const list = sheet.querySelector('.writing-list');
    sheet.querySelector('button').onclick = () => sheet.close();
    const buttons = [];
    function select(num) {
      story.dataset.writing = num;
      for (const btn of buttons) {
        btn.setAttribute('aria-pressed', String(btn.dataset.writing === num));
      }
    }
    function tryStyle(num) {
      select(num);
      const next = new URL(location.href);
      next.searchParams.set('writing', num);
      history.replaceState(history.state, '', next);
      sheet.close();
    }
    const heading = story.querySelector('#story-us').textContent;
    const line = story.querySelector('#story-us + p .paper-ink').firstChild.textContent;
    choices.forEach((name, i) => {
      const num = String(i + 1);
      const number = document.createElement('button');
      number.type = 'button';
      number.dataset.writing = num;
      number.textContent = num;
      number.setAttribute('aria-label', num + '번 ' + name);
      number.onclick = () => tryStyle(num);
      const sample = number.cloneNode(false);
      sample.innerHTML = `<span class="writing-name"><b>${num}</b>${name}</span>
        <span class="writing-example"><span>${heading}</span><span>${line}</span></span>`;
      sample.onclick = () => tryStyle(num);
      toolbar.append(number);
      list.append(sample);
      buttons.push(number, sample);
    });
    const compare = document.createElement('button');
    compare.type = 'button';
    compare.textContent = '모아보기';
    compare.setAttribute('aria-haspopup', 'dialog');
    compare.onclick = () => sheet.showModal();
    toolbar.append(compare);
    document.body.append(toolbar, sheet);
    select(initial === 'compare' ? '3' : initial);
    if (initial === 'compare') sheet.showModal();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', preview, {once:true});
  else preview();
})();
