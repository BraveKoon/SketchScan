# SketchScan

카메라로 문서를 찍거나 사진을 불러와 **PDF로 만드는 무료 스캐너**. Sketch 시리즈 앱 중 하나입니다.

- **iOS 앱** (`mobile/`, Expo/React Native) — GitHub Actions가 빌드해서 TestFlight로 올립니다 (EAS 미사용)
- **Windows `.exe` / macOS `.pkg`** (`desktop/`, Electron) — GitHub Actions가 설치 파일을 만들어 Release에 붙입니다
- **SketchTools 묶음 다운로드용** `sketchtool.json` — 고정된 다운로드 주소를 담은 매니페스트

디자인: Claude 톤의 베이지 배경 + 흰색 카드 + 오렌지 포인트. 사용자 친화적인 UI가 최우선입니다.

## iOS 화면 구성
SketchPDF 와 같은 구성입니다. 아래에 떠 있는 탭 4개(홈 / 파일 / 검색 / 도구)가 있고, 촬영·페이지 편집처럼 화면 전체를 쓰는 곳에서는 숨깁니다. 최근 문서를 누르면 "이어서 작업하기" 화면이 열립니다. 도구 목록은 `mobile/src/tools.ts` 한 곳에서 관리합니다.

## 최근 파일 · 이어서 작업
페이지를 추가하거나 고칠 때마다 자동 저장됩니다. 첫 화면에 최근에 편집한 문서가 **전부** 최신순으로 뜨고, 누르면 순서·회전·필터·저장 설정까지 그대로 이어집니다.
- iOS: 앱의 문서 폴더 `scans/<문서>/` · 데스크톱: 사용자 데이터 폴더 `scans/<문서>/` (`doc.json` + 쪽별 원본 이미지)
- 모두 기기 안에만 있고, 첫 화면의 ✕ 로 지울 수 있습니다.

## 한글(HWP · HWPX)
- **열기**: `.hwp` / `.hwpx` 의 각 쪽이 스캔 페이지로 들어와 사진과 섞어 편집할 수 있습니다.
- **저장**: PDF 외에 HWPX / HWP 로도 저장합니다. 스캔한 쪽이 그림으로 들어가며, 글자를 편집할 수 있는 문서로 바꿔 주지는 않습니다(OCR 없음).
- 암호가 걸린 문서는 열 수 없습니다. 문서에 쓰인 글꼴이 기기에 없으면 비슷한 글꼴로 표시됩니다.
- 엔진: [rhwp](https://github.com/edwardkim/rhwp) (`@rhwp/core`, MIT). iOS 의 JS 엔진에는 WebAssembly 가 없어 숨은 WebView 에서 돌립니다. 그 파일(`mobile/assets/generated/hwp-engine.html`)은 `npm install` / `npm ci` 때 자동 생성됩니다.
- 본 제품은 한글과컴퓨터의 한글 문서 파일(.hwp) 공개 문서를 참고하여 개발하였습니다.

## 전부 무료
유료 앱에서 흔히 잠가 두는 기능을 모두 열어 뒀습니다.

| 기능 | SketchScan |
|---|---|
| 페이지 수 | 제한 없음 |
| 워터마크 | 없음 |
| 광고 · 로그인 · 구독 | 없음 |
| 필터 (선명하게 / 흑백 / 문서) | ✅ 페이지별, 또는 전체 적용 |
| 회전 · 순서 변경 · 삭제 | ✅ |
| 최근 파일 자동 저장 · 이어서 작업 | ✅ 개수 제한 없음 |
| 한글(HWP · HWPX) 열기 · 저장 | ✅ |
| 연속 촬영 / 앨범·파일에서 가져오기 | ✅ (데스크톱은 웹캠·드래그 앤 드롭) |
| 용지 A4 / Letter / 이미지 크기, 여백, 화질 | ✅ |
| 오프라인 · 개인정보 | 모든 처리는 기기 안에서만. 서버 전송 없음 |

"문서" 필터는 그림자·조명 얼룩을 걷어내고 글자만 또렷하게 남깁니다 (`shared/filters.js`).

## 구조
```
shared/    필터(순수 픽셀 처리)·PDF 조립(pdf-lib)·한글 열기/만들기(rhwp) — 두 앱이 같은 코드를 씁니다 (원본)
mobile/    iOS 앱 (Expo SDK 58, TypeScript)
desktop/   Windows·macOS 앱 (Electron)
scripts/   sync-shared.sh — shared/ 를 mobile·desktop 으로 복사 (CI 가 동기화 여부를 검사)
docs/      TESTFLIGHT.md · SKETCHTOOLS.md
sketchtool.json   SketchTools 매니페스트
```

`shared/` 를 고쳤다면 `scripts/sync-shared.sh` 를 실행해 사본을 갱신하세요. 빠뜨리면 CI 가 실패합니다.

## 개발
```bash
# 공유 로직 + 데스크톱
cd desktop && npm install && npm test && npm start

# iOS (macOS + Xcode 필요, 또는 Expo Go)
cd mobile && npm install && npm run typecheck && npm run ios
```

## 배포
| 대상 | 방법 | 문서 |
|---|---|---|
| iOS TestFlight | Actions → **TestFlight** → Run workflow (또는 `v*` 태그) | [docs/TESTFLIGHT.md](docs/TESTFLIGHT.md) |
| Windows `.exe` / macOS `.pkg` | Actions → **Desktop installers** (또는 `v*` 태그 → Release 에 자동 첨부) | [docs/SKETCHTOOLS.md](docs/SKETCHTOOLS.md) |

## 알려진 한계
- iOS 앱은 **실기기·시뮬레이터에서 아직 실행해 보지 못했습니다** (개발 환경이 Linux). 첫 TestFlight 빌드가 첫 실기기 테스트입니다.
- 필터 미리보기는 근사치이고, 실제 PDF 에는 정밀 필터가 적용됩니다. iPhone 에서는 필터가 JS로 처리되어 페이지당 수 초 걸릴 수 있습니다.
- 만든 HWP/HWPX 는 rhwp 로 다시 여는 것까지 확인했고, 실제 한컴오피스에서는 아직 열어 보지 못했습니다.
- 자동 문서 테두리 인식(원근 보정)·OCR 은 아직 없습니다.
- 데스크톱 설치 파일은 코드 서명이 되어 있지 않아 Windows SmartScreen / macOS Gatekeeper 경고가 뜹니다.
