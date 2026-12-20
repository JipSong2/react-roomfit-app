// src/domain/constants.ts
// 주요 기능: 제한값, 기본값, 임계값 등 프로젝트 전체에서 쓰는 상수 모음 (매직 넘버 방지)
// 적용 개념: 상수 모듈
// 상호작용 연계: 입력 검증(schema.ts), 배치 판정(placement.ts), 스냅(snap.ts), 화면 컴포넌트가 함께 사용.
//               값의 의미는 요구사항_명세서.md 6장(입력값 제약)과 같음.

import type { SurfaceId, ThemeId } from '../types/domain';

// ── 방 ──
export const ROOM_MIN = 100; // 방 가로·세로 최소 (cm)
export const ROOM_MAX = 2000;
export const ROOM_NAME_MAX = 30;
export const MAX_ROOMS = 50;

// ── 배치 불가 구역 ──
export const OBSTACLE_MIN = 10; // 구역 가로·세로 최소 (cm)
export const OBSTACLE_LABEL_MAX = 20;

// ── 문·창문 ──
export const DOOR_MIN = 60;
export const DOOR_MAX = 150;
export const DOOR_DEFAULT = 90;
export const WINDOW_MIN = 50;
export const WINDOW_MAX = 400;
export const WINDOW_DEFAULT = 150;

// ── 가구 ──
export const FURNITURE_MIN = 10; // 가구 가로·세로 최소 (cm)
export const FURNITURE_MAX = 500;
export const FURNITURE_NAME_MAX = 20;
export const PRICE_MAX = 100_000_000; // 가구 1개 가격 상한 (원)
export const BUDGET_MAX = 10_000_000_000; // 목표 예산 상한 (원)
export const MAX_ITEMS = 200; // 방 하나에 놓을 수 있는 가구 수
export const MAX_CUSTOM_TYPES = 100; // 사용자 지정 가구 등록 수

// ── 격자·스냅 ──
export const GRID_SIZES = [5, 10, 50] as const; // 선택 가능한 격자 간격 (cm)
export const GRID_DEFAULT = 10;
export const SNAP_THRESHOLD_PX = 10; // 가장자리 자석이 붙는 거리 (화면 px). cm 환산은 px / scale

// ── 화면(뷰포트) ──
export const SCALE_MIN = 0.05; // 확대 배율 범위 (1cm = 몇 px)
export const SCALE_MAX = 3;
export const FIT_PADDING_PX = 60; // '화면 맞춤' 때 방 주변 여백
export const DRAG_START_PX = 3; // 이 거리 이상 움직여야 드래그로 인정 (클릭과 구분)

// ── 동작 ──
export const HISTORY_LIMIT = 100; // 되돌리기 최대 단계
export const AUTOSAVE_DELAY_MS = 500; // 마지막 변경 후 자동 저장까지의 대기 시간
export const FREE_SPOT_MIN_STEP = 10; // 빈 자리 탐색 간격의 하한 (cm)

// ── 색 테마 ──
export const THEME_IDS: readonly ThemeId[] = ['teal', 'wood', 'mono', 'lavender', 'pink']; // data/themes.ts의 팔레트와 같은 순서·같은 id
export const THEME_DEFAULT: ThemeId = 'teal';
export const SURFACE_IDS: readonly SurfaceId[] = ['light', 'panels', 'tint', 'dark']; // data/themes.ts의 SURFACES와 같은 순서·같은 id
export const SURFACE_DEFAULT: SurfaceId = 'light';
