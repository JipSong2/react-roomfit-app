// src/domain/testFactories.ts
// 주요 기능: 테스트에서 방, 가구, 구역, 문·창문 데이터를 짧게 만들어 주는 도우미 (테스트 전용)
// 적용 개념: 팩토리 함수, Partial 타입으로 일부 값만 덮어쓰기
// 상호작용 연계: domain/*.test.ts에서만 사용. 앱 코드(화면·훅·상태)에서는 불러오지 않음.
//
// 사용 예시: makeItem({ id: 'sofa', x: 100, y: 50, width: 210, depth: 90 })
//   -> 나머지 값(가격, 색, 회전 등)은 기본값으로 채워짐

import type { EditorDoc, Obstacle, Opening, PlacedItem, Rect, RoomDocument, RoomSpec } from '../types/domain';

// 기본 방: 가로 400 × 세로 300, 구역·문·창문 없음
export const makeRoom = (overrides: Partial<RoomSpec> = {}): RoomSpec => ({
    width: 400,
    depth: 300,
    obstacles: [],
    openings: [],
    ...overrides,
});

// 기본 가구: 100×50, (0,0), 회전 없음, 겹침 허용 아님
export const makeItem = (overrides: Partial<PlacedItem> = {}): PlacedItem => ({
    id: 'item',
    typeId: null,
    name: '테스트 가구',
    width: 100,
    depth: 50,
    price: 10000,
    color: '#cccccc',
    allowOverlap: false,
    x: 0,
    y: 0,
    rotation: 0,
    locked: false,
    ...overrides,
});

export const makeObstacle = (overrides: Partial<Obstacle> = {}): Obstacle => ({
    id: 'obstacle',
    x: 0,
    y: 0,
    width: 100,
    depth: 100,
    kind: 'pillar',
    label: '',
    ...overrides,
});

// 기본 개구부: 아래 벽의 문, 위치 50, 너비 90
export const makeOpening = (overrides: Partial<Opening> = {}): Opening => ({
    id: 'opening',
    kind: 'door',
    wall: 'bottom',
    offset: 50,
    width: 90,
    hinge: 'start',
    ...overrides,
});

// 사각형을 짧게 만들기: rect(0, 0, 10, 10)
export const rect = (x: number, y: number, width: number, depth: number): Rect => ({
    x,
    y,
    width,
    depth,
});

// 에디터 문서 상태 (되돌리기 대상): makeEditorDoc({ items: [makeItem()] })
export const makeEditorDoc = (overrides: Partial<EditorDoc> = {}): EditorDoc => ({
    room: makeRoom(),
    items: [],
    ...overrides,
});

// 저장되는 방 문서 (정상 상태): makeDocument({ name: '내 방' })
export const makeDocument = (overrides: Partial<RoomDocument> = {}): RoomDocument => ({
    app: 'roomfit',
    schemaVersion: 1,
    id: 'room-1',
    name: '테스트 방',
    createdAt: '2026-12-09T00:00:00.000Z',
    updatedAt: '2026-12-09T00:00:00.000Z',
    room: makeRoom(),
    items: [],
    budget: null,
    ...overrides,
});
