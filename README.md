# RoomFit

내 방에 가구를 미리 놓아 보는 **2D 방 배치 & 인테리어 시뮬레이터** (리액트 프로그래밍 기말 프로젝트).
방 크기를 입력하고 가구를 끌어다 배치하면서 겹침·벽 간격·총 가격·공간 점유율을 실시간으로 확인하고,
결과를 PNG나 JSON 파일로 저장할 수 있어요. 서버 없이 브라우저(localStorage)에 저장합니다.

## 개발 환경

- Node.js `^20.19.0 || >=22.12.0` (`node -v`로 확인)
- React · TypeScript · Vite · React Router · Tailwind CSS · Vitest

## 명령어

| 명령어 | 설명 |
|---|---|
| `npm install` | 의존성 설치 (처음 한 번) |
| `npm run dev` | 개발 서버 실행 (http://localhost:5173) |
| `npm test` | 단위 테스트 한 번 실행 |
| `npm run test:watch` | 파일을 저장할 때마다 테스트 자동 실행 |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm run build` | 타입 검사 + 배포용 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과 미리보기 |

## 배포 (Vercel)

`vercel.json`에 SPA 경로 폴백 설정이 들어 있어서, `/editor/…` 같은 주소에서 새로고침해도 404가 나지 않아요.

## 문서

개발 방식과 범위는 `요구사항_명세서.md`, `프로젝트_설계서.md`를 따릅니다. (프로젝트 폴더 밖에서 관리)
