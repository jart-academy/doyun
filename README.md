# 도윤이 학원 시간표 (PWA)

휴대폰 홈 화면에 앱처럼 설치하는 학원 시간표예요. 인터넷이 없어도 열리고,
가족 구글 계정으로 로그인하면 휴원·임시 변경·메모를 함께 보고 고칠 수 있어요.

## 파일

| 파일 | 하는 일 |
|---|---|
| `index.html` | 앱 화면 전체 |
| `schedule.json` | **기본 시간표**. 앱과 알림 서버가 함께 읽어요. 시간표는 여기만 고치면 돼요 |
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

- 기본 시간표: `schedule.json`, 디자인: `index.html` 을 고쳐서 GitHub에 다시 올리면 돼요. 앱은 다음에 열 때 새 버전을 받아요
  (안 바뀌어 보이면 앱을 완전히 닫았다 다시 열어 주세요).
- `sw.js` 의 파일 목록을 바꿨을 때만 `VERSION` 숫자를 올려요 (`doyun-v1` → `doyun-v2`).

## 알아 두기

- GitHub Pages는 **공개 사이트**예요. 주소를 아는 사람은 기본 시간표(이름·학원·시간)를 볼 수 있어요.
  가족이 바꾼 내용(휴원·메모 등)은 로그인한 가족만 볼 수 있어요.
  걱정되면 `index.html` 의 학원 이름이나 제목을 별명으로 바꿔 두세요.
- claude.ai 버전에 저장돼 있던 변경 사항은 자동으로 옮겨지지 않아요. 다가오는 변경만 새 앱에서 다시 입력해 주세요.

## 변경 알림 (푸시)

다른 가족이 휴원·임시 변경·메모·일정 추가를 등록하면 휴대폰으로 알림이 와요. **내가 등록한 건 나에게 오지 않아요.**

- `functions/index.js`: 변경이 등록되면 알림을 보내는 서버 함수 (Firebase Cloud Functions)
- `sw.js` 아래쪽: 받은 알림을 휴대폰 알림으로 띄움

### 처음 한 번 설정

1. **요금제**: Firebase 콘솔 왼쪽 아래 **업그레이드** → **Blaze(종량제)**. 가족 사용량은 무료 한도 안이에요.
   예산 알림을 1,000원 정도로 걸어 두면 안심돼요.
2. **규칙**: Firestore → 규칙에 `firestore.rules`의 `match /tokens/{token} { ... }` 블록을 `match /changes/{id}` 위에 추가하고 **게시**.
3. **서버 함수 올리기**: https://shell.cloud.google.com 을 열고 (Firebase와 같은 구글 계정) 아래를 붙여 넣기
   ```
   git clone https://github.com/jart-academy/doyun && cd doyun
   npm --prefix functions install
   npx -y firebase-tools@latest deploy --only functions --project doyun-b495d --force
   ```
   - 로그인하라고 나오면 `npx -y firebase-tools@latest login --no-localhost` 를 먼저 실행하고 안내대로.
   - 처음엔 "권한/Eventarc" 오류가 날 수 있어요. 5분 뒤 마지막 줄만 다시 실행하면 돼요.

### 각 휴대폰에서

앱(홈 화면에 설치한 것) → 맨 아래 **🔔 알림 켜기** → 허용.
아이폰은 iOS 16.4 이상, **홈 화면에 추가한 앱**에서만 돼요.

### 일정 알림 (학원 차량·아빠 차 포함)

그날 **첫 일정은 30분 전**, **두 번째부터는 10분 전**에 알림을 켠 가족 모두에게 알림이 가요.
휴원이면 안 가고, 임시 변경이면 바뀐 시간 기준, 앱에서 추가한 일정도 순서에 들어가요. 하원은 알리지 않아요.
첫 단계가 `"bus"`(학원 차량)이면 "🚌 학원 차량 탑승" 알림으로,
`"car"`(아빠 차)이면 **🚗 아빠 차 알림 받기**를 켠 휴대폰에는 "🚗 아빠 차로 등원" 알림, 나머지에는 일반 일정 알림으로 가요
(앱 맨 아래 알림 칸에서 켜요. 규칙의 tokens 블록에 `'car'`가 있어야 저장돼요).
시간을 바꾸려면 `functions/index.js`의 `FIRST_LEAD_MIN`·`NEXT_LEAD_MIN`을 고치고 아래처럼 다시 올려요.

### 서버 함수를 고친 뒤 다시 올리기

Cloud Shell에서:
```
cd ~/doyun && git pull && npm --prefix functions install && npx -y firebase-tools@latest deploy --only functions --project doyun-b495d --force
```
(`schedule.json`만 고쳤을 땐 다시 올릴 필요 없어요. 서버가 10분 안에 새 시간표를 읽어요.)

### 가족 한마디

앱 위쪽 **💬 한마디**로 가족에게 짧은 말(60자)을 보내요. 앱 맨 위에 **보낸 날 밤 12시까지**(최소 2시간) 보이고,
보낸 사람을 뺀 가족에게 알림이 가요. 내가 쓴 말은 ✕로 먼저 지울 수 있어요.
규칙에 `match /messages/{id} { ... }` 블록이 있어야 해요.
