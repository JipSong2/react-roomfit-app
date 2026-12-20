// src/types/domain.ts
// 주요 기능: 프로젝트 전체에서 쓰는 도메인 타입 정의 (좌표, 가구, 방, 저장 문서, 라이브러리, 설정)
// 적용 개념: TypeScript Interface & Type
// 상호작용 연계: domain/, state/, storage/, components/ 등 모든 계층이 이 파일의 타입을 참조함.
//
// [좌표 규칙 - 프로젝트_설계서.md 5장]
//   - 모든 좌표와 길이는 cm 단위의 '정수'
//   - 원점은 방 왼쪽 위, x는 오른쪽, y는 '아래쪽'으로 증가
//   - width = 가로(x 방향 길이), depth = 세로(y 방향 길이)  ※ 가구의 '높이'는 다루지 않음

export type Rotation = 0 | 90 | 180 | 270; // 시계 방향 회전 각도
export type WallSide = 'top' | 'right' | 'bottom' | 'left';

export interface Point {
    x: number;
    y: number;
}

export interface Size {
    width: number;
    depth: number;
}

export interface Rect {
    x: number;
    y: number;
    width: number;
    depth: number;
}

// ─────────────────────────────────────────────
// 가구
// ─────────────────────────────────────────────
export type FurnitureCategory =
    | 'bedroom'
    | 'living'
    | 'dining'
    | 'office'
    | 'storage'
    | 'etc'
    | 'custom';

// 카탈로그에 있는 가구 '정의'
export interface FurnitureType {
    id: string; // 프리셋은 고정 문자열('bed-single'), 사용자 지정 가구는 createId()
    name: string; // 1~20자
    category: FurnitureCategory;
    width: number; // 가로(cm) 10~500
    depth: number; // 세로(cm) 10~500
    price: number; // 원, 0~100,000,000
    color: string; // '#rrggbb'
    allowOverlap: boolean; // 러그처럼 다른 가구 아래에 깔 수 있는지
    isPreset: boolean;
}

// 방에 실제로 놓인 가구 '인스턴스'
// 놓는 시점의 종류 정보를 복사(스냅샷)해서 가지므로, 카탈로그를 고치거나 지워도 영향받지 않음
export interface PlacedItem {
    id: string;
    typeId: string | null; // 원본 종류 id (품목별 소계 묶음용). 원본이 삭제돼도 그대로 유지
    name: string;
    width: number; // 회전 '전' 원본 크기
    depth: number;
    price: number;
    color: string;
    allowOverlap: boolean;
    x: number; // 회전을 반영한 점유 영역의 왼쪽 위 (cm)
    y: number;
    rotation: Rotation;
    locked: boolean;
}

// ─────────────────────────────────────────────
// 방
// ─────────────────────────────────────────────
export type ObstacleKind = 'pillar' | 'builtin' | 'other'; // 기둥 / 붙박이 / 기타

// 가구를 놓을 수 없는 직사각형 구역
export interface Obstacle {
    id: string;
    x: number;
    y: number;
    width: number;
    depth: number;
    kind: ObstacleKind;
    label: string; // 0~20자
}

export type OpeningKind = 'door' | 'window';

// 벽에 있는 문 또는 창문
export interface Opening {
    id: string;
    kind: OpeningKind;
    wall: WallSide;
    offset: number; // 벽 시작점에서의 거리 (top/bottom은 왼쪽 끝, left/right는 위쪽 끝 기준)
    width: number; // 문 60~150, 창문 50~400
    hinge: 'start' | 'end'; // 문 경첩 위치(그림용). 창문은 무시
}

export interface RoomSpec {
    width: number; // 100~2000
    depth: number;
    obstacles: Obstacle[];
    openings: Opening[];
}

// ─────────────────────────────────────────────
// 에디터 문서 상태
// ─────────────────────────────────────────────

// 에디터에서 '되돌리기' 대상이 되는 상태: 방 설정 + 배치된 가구
// (선택, 확대/이동, 예산, 설정은 포함하지 않음)
export interface EditorDoc {
    room: RoomSpec;
    items: PlacedItem[]; // 배열 순서 = 그리기 순서
}

// ─────────────────────────────────────────────
// 저장되는 데이터
// ─────────────────────────────────────────────

// 방 하나의 전체 데이터 (localStorage / JSON 파일에 저장)
export interface RoomDocument {
    app: 'roomfit'; // 파일 종류 표시 (JSON 불러오기 때 RoomFit 파일인지 확인)
    schemaVersion: 1;
    id: string;
    name: string; // 1~30자
    createdAt: string; // ISO 8601
    updatedAt: string;
    room: RoomSpec;
    items: PlacedItem[]; // 배열 순서 = 그리기 순서 (뒤쪽이 위에 그려짐)
    budget: number | null;
}

// 방 목록 카드에 보여줄 요약 (저장하지 않고 문서에서 계산)
export interface RoomSummary {
    id: string;
    name: string;
    width: number;
    depth: number;
    itemCount: number;
    totalPrice: number;
    updatedAt: string;
}

// 사용자 지정 가구와 즐겨찾기 (모든 방에서 공유)
export interface Library {
    schemaVersion: 1;
    customTypes: FurnitureType[]; // isPreset = false 인 가구만
    favoriteTypeIds: string[]; // 프리셋·사용자 지정 가구 모두 대상
}

// 색 테마 (앱 전체의 주 색상 팔레트). 팔레트 값은 data/themes.ts, 선택은 모든 화면 상단 헤더에서
export type ThemeId = 'teal' | 'wood' | 'mono' | 'lavender' | 'pink';

// 화면 스타일 (바탕을 얼마나 칠할지): 밝게 / 패널 색조(헤더·양옆 패널만) / 색조(바탕 전체) / 다크. 색 테마와 따로 고르고 조합함
export type SurfaceId = 'light' | 'panels' | 'tint' | 'dark';

// 에디터 설정 (모든 방에서 공유)
export interface Settings {
    schemaVersion: 1;
    gridEnabled: boolean; // 격자 표시 + 격자 스냅 (기본 true)
    gridSize: 5 | 10 | 50; // 기본 10
    edgeSnapEnabled: boolean; // 가장자리(벽) 자석 (기본 true)
    showDimensions: boolean; // 치수 표시 (기본 true)
    showLabels: boolean; // 가구 이름 표시 (기본 true)
    theme: ThemeId; // 색 테마 (기본 'teal')
    surface: SurfaceId; // 화면 스타일 (기본 'light')
}
