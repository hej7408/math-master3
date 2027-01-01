# Netlify 배포 안내

이 앱은 **정적 사이트**(HTML·CSS·JS)이고, AI 기능만 **서버 함수 1개**(`netlify/functions/ai.mjs`)를 씁니다.
AI 기능이 필요 없으면 방법 B로 1분이면 끝납니다.

| 방법 | 앱 전체 | AI(손글씨 판독·AI 코치) | 이럴 때 |
|---|---|---|---|
| **A. GitHub 연결 배포 (권장)** | ✅ | ✅ | 정식 운영. 푸시하면 자동 재배포 |
| **B. 드래그 앤 드롭 (zip/폴더)** | ✅ | ⚠️ 함수가 올라간다고 보장할 수 없음 | AI 없이 빠르게 올릴 때 |

## A. GitHub 연결 배포 (권장)

1. 이 폴더를 GitHub 저장소에 올립니다. (`git push`)
2. Netlify → **Add new site → Import an existing project → GitHub** → 저장소 선택
3. 빌드 설정: **Build command 비움 / Publish directory `.`** (`netlify.toml`에 이미 들어 있어요. 그대로 Deploy)
4. AI를 쓰려면 **Site configuration → Environment variables**에 추가
   - `ANTHROPIC_API_KEY` = Anthropic API 키
   - `CLASS_CODE` = 학급 코드
   - (선택) 지출 상한·모델·만료일 → `AI_SETUP.md` 참고
5. **Deploys → Trigger deploy → Deploy site** 로 한 번 더 배포
6. 배포 주소에서 **🤖 AI 코치 → ⚙️ → 🔌 연결 확인** → “✅ 연결됐어요”가 나오면 완료

## B. 드래그 앤 드롭 (AI 없이)

1. Netlify → **Add new site → Deploy manually**
2. 이 zip을 풀어 나온 **폴더째**(또는 zip 그대로) 끌어다 놓기
3. 끝. 연산판·조작판·놀이터·모험·마블 등 AI 외 기능은 모두 동작합니다.
   AI 메뉴는 “AI 서버에 연결되지 않았어요”라고 나오고 다른 기능에는 영향이 없습니다.

> 드래그 앤 드롭으로도 함수가 배포되는지, `package.json` 의존성이 설치되는지는 확인하지 못했습니다. AI까지 쓰려면 A 방법을 쓰세요.

## 배포 후 확인 체크리스트

- [ ] 홈이 열리고 메뉴(홈·배우기·놀이·선생님)가 보인다
- [ ] 연산판에서 문제 1개를 끝까지 풀 수 있다
- [ ] 폰에서 열어 본다 (메뉴가 잘 펼쳐지는지)
- [ ] (AI 사용 시) 연결 확인이 ✅, 손글씨 판독 1회 성공, Anthropic 콘솔에서 사용량이 잡히는지
- [ ] 사이트 이름·주소 정하기: Site configuration → Site name (예: `math-doctor-master`)

## 업데이트할 때

- 방법 A: 파일을 고치고 `git push` → 자동 재배포
- 서비스 워커 캐시: `index.html`의 버전 문자열(`3.4.0`)과 `sw.js`의 `CACHE` 이름을 함께 올리면 학생 기기에서도 새 버전이 받아집니다.

## 포함된 파일

```
index.html  manifest.webmanifest  sw.js        ← 진입점 · 설치형 웹앱(PWA) · 오프라인 캐시
css/  js/  assets/  vendor/                     ← 화면·기능·이미지(원작 사진 포함)
netlify.toml  package.json  netlify/functions/ai.mjs   ← AI 서버 함수(Netlify 전용)
README.md  AI_SETUP.md  DEPLOY_NETLIFY.md       ← 설명서
```
(개발용 `tests.html`, `js/tests.js`, `.claude/` 는 배포 zip에서 뺐어요.)
