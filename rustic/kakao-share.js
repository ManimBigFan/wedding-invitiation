(() => {
  'use strict';
  const root = 'https://gihun-seungmi-270328.kr/rustic/';
  const web = url => ({ webUrl: url, mobileWebUrl: url });
  const message = {
    objectType: 'feed',
    content: {
      title: '이기훈 ❤️ 한승미 결혼합니다.',
      description: '2027년 3월 28일 일요일 오전 11시 30분\n더채플앳청담 6층 채플홀',
      imageUrl: root + 'photos/garden-portrait.jpg',
      imageWidth: 600,
      imageHeight: 800,
      link: web(root)
    },
    buttons: [
      { title: '청첩장 보기', link: web(root) },
      { title: '위치 보기', link: web(root + '?view=location#location') }
    ]
  };

  // The preview and the Kakao feed are rendered from the same fields.
  const preview = document.getElementById('share-preview');
  if (preview) {
    const image = preview.querySelector('img');
    image.src = message.content.imageUrl;
    preview.querySelector('h1').textContent = message.content.title;
    preview.querySelector('p').textContent = message.content.description;
    preview.querySelectorAll('nav a').forEach((anchor, index) => {
      const entry = message.buttons[index];
      anchor.href = entry.link.webUrl;
      anchor.textContent = entry.title;
    });
  }

  const button = document.getElementById('share-kakao');
  const key = (window.WEDDING_KAKAO_JS_KEY || '').trim();
  if (!button || !/^[a-f0-9]{32}$/i.test(key) || location.origin !== new URL(root).origin) return;

  // Load the SDK only after configuration. Keep the browser share button independent.
  const sdk = document.createElement('script');
  sdk.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js';
  sdk.integrity = 'sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj';
  sdk.crossOrigin = 'anonymous';
  const status = document.getElementById('kakao-status');
  function unavailable() {
    status.textContent = preview
      ? '카카오톡 공유를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
      : '카카오톡을 열 수 없어요. 아래의 청첩장 공유하기를 이용해 주세요.';
    status.hidden = false;
  }
  sdk.onerror = () => { if (preview) unavailable(); };
  sdk.onload = () => {
    const kakao = window.Kakao;
    try {
      if (!kakao.isInitialized()) kakao.init(key);
      if (!kakao.isInitialized() || typeof kakao.Share?.sendDefault !== 'function') throw new Error();
    } catch {
      if (preview) unavailable();
      return;
    }
    button.addEventListener('click', () => {
      status.hidden = true;
      try {
        kakao.Share.sendDefault(message);
      } catch {
        unavailable();
      }
    });
    button.hidden = false;
  };
  document.head.appendChild(sdk);
})();
