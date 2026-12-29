# 기훈 · 승미의 모바일 청첩장

[공개 청첩장](https://gihun-seungmi-270328.kr/rustic/)에서 기훈과 승미의 사진을 넘겨 보고 예식 일정을 저장할 수 있습니다. 2027년 3월 28일 일요일 오전 11시 30분, 더채플앳청담 6층 채플홀에서 만납니다.

## 사진 우표

기본 표지에서 양옆 우표가 펼쳐집니다. 사진을 좌우로 밀거나 옆 사진 또는 화살표를 누르면 한 장씩 넘어갑니다. 모아보기를 누르면 사진 다섯 장이 두 줄로 정렬되고 날짜 우표가 마지막에 찍힙니다. 각 사진을 누르면 전체 구도를 볼 수 있고, 확대 화면에서도 손가락과 방향키로 넘기거나 흑백으로 바꿀 수 있습니다. 동작 줄이기 설정을 지원합니다.

공개용 사진은 `photos/`에 둡니다. 파일 이름은 표지 순서대로 `garden`, `doorway`, `bloom`, `dance`, `terrace`입니다. 원본의 촬영 정보를 제거하고 1200×1800 크기의 WebP와 480×720 크기의 `-sm.webp` 파일로 저장합니다. 사진이 바뀌면 `index.html`에서 사진 설명과 버튼 이름도 확인하세요. 공유 미리보기는 Our Album 첫 사진인 `photos/flowers.webp`를 사용합니다. 루트와 `rustic/`의 HTML 모두 1200×630 크기의 `rustic/photos/flowers-share.jpg`를 참조합니다. 사진을 교체할 때는 두 HTML의 `og:image`와 `twitter:image`, 각 사진 설명을 함께 변경합니다.

기존 시안 링크는 [기본](https://gihun-seungmi-270328.kr/rustic/?design=letter), [사진](https://gihun-seungmi-270328.kr/rustic/?design=photo), [여백](https://gihun-seungmi-270328.kr/rustic/?design=emboss)으로 유지됩니다.

## 구성

- `cover.css`는 표지의 영문 이름, 이름, 날짜와 장소 배치를 담당합니다.
- `postal-scene.css`는 우표 배열, 사진 구도, 천공 테두리와 동작을 관리합니다.
- `stationery.css`와 `styles.css`는 안내 메뉴, 본문, 예식 정보와 공통 화면을 구성합니다.
- `art/`에는 영문 이름, 하트, 날짜, 약도, 우표 모양의 SVG가 있습니다.
- `interactions.js`는 우표 넘기기와 모아보기, 서명과 예식 날짜의 손그림 연출을 제어합니다.
- `script.js`는 사진 확대, 시안 선택, 일정 저장, 주소 복사, 공유 기능을 처리합니다.
- `config.js`와 `guest-upload.js`는 사진 전송 설정 및 파일 선택, 미리보기, 전송과 재시도를 담당합니다.

## 사진·영상 보내기

청첩장에서 이름과 파일을 고른 뒤 **올리기**를 누릅니다. 최대 100개, 파일당 80 MiB, 한 번에 총 1 GiB입니다. 각 파일은 서버 저장이 확인된 뒤 완료로 표시됩니다. 실패한 파일은 같은 화면에서 다시 전송할 수 있습니다.

프런트엔드는 GitHub Pages의 정적 파일입니다. 실제 업로드는 별도의 Sites 서버가 D1에 접수 정보를, 비공개 R2에 원본을 저장합니다. 다른 LLM에 전달하는 압축파일의 `upload-service/`에 서버 소스가 포함됩니다.

관리 화면: https://gihun-seungmi-wedding-snap.leegihun42.chatgpt.site/admin

청첩장을 만든 소유자 계정으로 ChatGPT 로그인해야 원본 조회·다운로드·삭제가 가능합니다. 하객에게는 사진 목록이나 원본 주소를 공개하지 않습니다. 서버 환경 변수 `ADMIN_EMAIL`은 관리 계정 확인용이며 서버의 비밀 환경 변수로 설정합니다. GitHub 소스에 넣지 않습니다.

실제 전송은 허용된 GitHub Pages 주소와 서비스 주소에서 사용합니다. ZIP에서 HTML을 직접 열면 디자인은 확인할 수 있지만 브라우저의 출처 정책상 실제 업로드는 라이브 주소에서 확인해야 합니다. 개발 시에는 서버의 허용 출처 목록을 명시적으로 수정하세요.

## 수정 및 배포

정적 파일은 별도 빌드 없이 저장소 `main`에 올리면 GitHub Pages가 배포합니다. 이름·문구·장소는 HTML, 예식 날짜는 `script.js`, HTML 달력과 `art/calendar.svg`를 함께 변경합니다. 서버 배포는 `upload-service/README.md`를 참고하세요.

확인되지 않은 전화번호·계좌·주차 안내·경품 약속은 넣지 않았습니다. RSVP 수집 기능도 없습니다.
