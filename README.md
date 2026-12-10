# 도윤이 학원 시간표 (PWA)

휴대폰 홈 화면에 앱처럼 설치하는 학원 시간표예요. 인터넷이 없어도 열리고,
가족 구글 계정으로 로그인하면 휴원·임시 변경·메모를 함께 보고 고칠 수 있어요.

## 파일

| 파일 | 하는 일 |
|---|---|
| `index.html` | 앱 화면 전체. **기본 시간표는 이 파일 위쪽 `WEEK` 부분**에서 고쳐요 |
| `manifest.json` | 앱 이름·아이콘 (설치용) |
| `sw.js` | 오프라인 동작 |
| `firebase-config.js` | 가족 공유용 Firebase 주소 (2단계에서 채움) |
| `firestore.rules` | 누가 읽고 쓸 수 있는지 (3단계에서 Firebase에 붙여 넣음) |
| `icons/` | 앱 아이콘 |

## 1단계 — GitHub에 올리기

1. GitHub에서 새 저장소를 만들어요 (예: `academy`). GitHub Pages 무료 버전은 **Public** 저장소여야 해요.
2. 이 폴더의 파일을 **모두** 저장소에 올려요 (Add file → Upload files, `icons` 폴더 포함).
3. 저장소 **Settings → Pages** → Source: `Deploy from a branch`, Branch: `main` / `/(root)` → Save.
4. 1~2분 뒤 `https://계정이름.github.io/academy/` 에서 열려요.

> 여기까지만 해도 기본 시간표 앱으로 설치해서 쓸 수 있어요.

## 2단계 — Firebase 프로젝트 만들기 (가족 공유용, 무료)

1. https://console.firebase.google.com 에서 **프로젝트 추가** (이름 예: `doyun-schedule`, 애널리틱스는 꺼도 돼요).
2. 프로젝트 홈에서 **웹 앱 추가(</> 아이콘)** → 이름 아무거나 → 나오는 `firebaseConfig = { ... }` 값을 복사해요.
3. `firebase-config.js`의 `window.FIREBASE_CONFIG = null;` 을 복사한 값으로 바꿔요.

## 3단계 — 로그인과 저장소 켜기

1. **Authentication → 시작하기 → 로그인 방법 → Google** 사용 설정.
2. **Authentication → 설정 → 승인된 도메인 → 도메인 추가**: `계정이름.github.io`
3. **Firestore Database → 데이터베이스 만들기** → 위치 `asia-northeast3 (서울)` → 프로덕션 모드.
4. **Firestore → 규칙** 탭에 `firestore.rules` 내용을 붙여 넣고,
   `family1@gmail.com`, `family2@gmail.com` 을 **가족 구글 이메일**로 바꾼 뒤 **게시**.
   (사람을 늘리려면 줄을 추가하면 돼요)
5. 바꾼 `firebase-config.js` 를 GitHub에 다시 올려요.

이제 앱 아래쪽 **구글로 로그인** → 등록된 계정이면 각 수업에 [변경] 버튼이 생겨요.

## 휴대폰에 설치

- **아이폰**: 사파리로 열기 → 아래 공유 버튼 → **홈 화면에 추가**
- **안드로이드**: 크롬으로 열기 → 위쪽 [📲 앱 설치] 버튼 (또는 ⋮ → 앱 설치)

## 나중에 고칠 때

- 기본 시간표·디자인: `index.html` 을 고쳐서 GitHub에 다시 올리면 돼요. 앱은 다음에 열 때 새 버전을 받아요
  (안 바뀌어 보이면 앱을 완전히 닫았다 다시 열어 주세요).
- `sw.js` 의 파일 목록을 바꿨을 때만 `VERSION` 숫자를 올려요 (`doyun-v1` → `doyun-v2`).

## 알아 두기

- GitHub Pages는 **공개 사이트**예요. 주소를 아는 사람은 기본 시간표(이름·학원·시간)를 볼 수 있어요.
  가족이 바꾼 내용(휴원·메모 등)은 로그인한 가족만 볼 수 있어요.
  걱정되면 `index.html` 의 학원 이름이나 제목을 별명으로 바꿔 두세요.
- claude.ai 버전에 저장돼 있던 변경 사항은 자동으로 옮겨지지 않아요. 다가오는 변경만 새 앱에서 다시 입력해 주세요.
