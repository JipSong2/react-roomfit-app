// src/domain/roomDraw.ts
// 주요 기능: 방 설정 모드에서 배치 불가 구역을 '그릴 때'와 '끌어 옮길 때'의 위치 결정 계산 (정수화 -> 방 안 가두기 -> 스냅 -> 규칙 판정)
// 적용 개념: 순수 함수, 파이프라인, 점(0×0 사각형) 스냅 재사용
// 상호작용 연계: hooks/useRoomDraw.ts(그리기)와 hooks/useObstacleDrag.ts(이동)가 포인터가 움직일 때마다 호출함.
//               규칙 판정은 commands.ts의 addObstacle / updateObstacle을 그대로 사용(단일 출처, 원칙 P-4):
//               구역은 방 안에 있어야 하고(가로·세로 최소 10cm), 이미 놓인 가구와 겹치면 안 됨. 구역끼리는 겹쳐도 됨. (FR-ROOM-03)
//
// ※ 그리기는 '시작점'과 '현재점'을 각각 스냅한 뒤 두 점으로 사각형을 만듦 -> 어느 방향으로 끌어도 같은 규칙

import type { EditorDoc, Obstacle, Point, Rect } from '../types/domain';
import { SNAP_THRESHOLD_PX, OBSTACLE_MIN } from './constants';
import { addObstacle, updateObstacle } from './commands';
import type { FailureCode } from './commands';
import { clampRectIntoRect } from './geometry';
import { getRoomRect } from './room';
import { buildSnapTargets, snapRect } from './snap';
import type { SnapTargets } from './snap';
import type { DragSettings } from './drag';

export interface AreaPreview {
    rect: Rect;
    valid: boolean;
    code: FailureCode | null; // 무효일 때 이유
    count?: number; // 'item-conflict'일 때 겹친 가구 수
    tooSmall: boolean; // 가로·세로가 최소 크기(10cm)보다 작음 (그리기 전용)
    guideXs: number[];
    guideYs: number[];
}

const toInt = (value: number): number => Math.round(value) || 0;
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max));

// 그리기용 스냅 대상: 방 벽, 막힌 영역(구역·문 열림)과 가구의 가장자리
export const buildDrawTargets = (doc: EditorDoc): SnapTargets => buildSnapTargets(doc.room, doc.items);

// 옮기기용 스냅 대상: 옮기는 구역 자신은 빼고 계산 (자기 원래 자리에 붙지 않도록)
export const buildObstacleMoveTargets = (doc: EditorDoc, obstacleId: string): SnapTargets =>
    buildSnapTargets(
        { ...doc.room, obstacles: doc.room.obstacles.filter(obstacle => obstacle.id !== obstacleId) },
        doc.items
    );

const toSnapOptions = (settings: DragSettings) => ({
    threshold: SNAP_THRESHOLD_PX / settings.scale,
    grid: settings.grid,
    edgeSnap: settings.edgeSnap,
});

// 점 하나를 스냅 (너비·높이 0인 사각형으로 만들어 snapRect를 재사용)
const snapPoint = (point: Point, targets: SnapTargets, settings: DragSettings) => {
    const result = snapRect({ x: point.x, y: point.y, width: 0, depth: 0 }, targets, toSnapOptions(settings));
    return { point: { x: result.rect.x, y: result.rect.y }, guideXs: result.guideXs, guideYs: result.guideYs };
};

// 사용 예시: computeDrawPreview({x:10,y:10}, {x:150,y:90}, doc, buildDrawTargets(doc), { scale: 1, grid: 10, edgeSnap: true })
export const computeDrawPreview = (
    start: Point,
    current: Point,
    doc: EditorDoc,
    targets: SnapTargets,
    settings: DragSettings
): AreaPreview => {
    const { width: roomWidth, depth: roomDepth } = doc.room;
    const prepare = (p: Point): Point => ({ x: clamp(toInt(p.x), 0, roomWidth), y: clamp(toInt(p.y), 0, roomDepth) });
    const finish = (p: Point): Point => ({ x: clamp(p.x, 0, roomWidth), y: clamp(p.y, 0, roomDepth) });

    const a = snapPoint(prepare(start), targets, settings);
    const b = snapPoint(prepare(current), targets, settings);
    const p1 = finish(a.point);
    const p2 = finish(b.point);

    const rect: Rect = {
        x: Math.min(p1.x, p2.x),
        y: Math.min(p1.y, p2.y),
        width: Math.abs(p1.x - p2.x),
        depth: Math.abs(p1.y - p2.y),
    };
    const guideXs = [...a.guideXs, ...b.guideXs];
    const guideYs = [...a.guideYs, ...b.guideYs];

    if (rect.width < OBSTACLE_MIN || rect.depth < OBSTACLE_MIN) {
        return { rect, valid: false, code: 'invalid-room', tooSmall: true, guideXs, guideYs };
    }

    const result = addObstacle(doc, { id: '__drawing__', ...rect, kind: 'other', label: '' });
    return result.ok
        ? { rect, valid: true, code: null, tooSmall: false, guideXs, guideYs }
        : { rect, valid: false, code: result.code, count: result.count, tooSmall: false, guideXs, guideYs };
};

// 구역을 끌어 옮길 때의 위치 (크기는 그대로)
export const computeObstacleMovePreview = (
    obstacle: Obstacle,
    pointer: Point,
    grabOffset: Point,
    doc: EditorDoc,
    targets: SnapTargets,
    settings: DragSettings
): AreaPreview => {
    const roomRect = getRoomRect(doc.room);
    const size = { width: obstacle.width, depth: obstacle.depth };

    const clamped = clampRectIntoRect(
        { x: toInt(pointer.x - grabOffset.x), y: toInt(pointer.y - grabOffset.y), ...size },
        roomRect
    );
    const snapped = snapRect(clamped, targets, toSnapOptions(settings));
    const rect = clampRectIntoRect(snapped.rect, roomRect);

    const result = updateObstacle(doc, obstacle.id, { x: rect.x, y: rect.y });
    return result.ok
        ? { rect, valid: true, code: null, tooSmall: false, guideXs: snapped.guideXs, guideYs: snapped.guideYs }
        : { rect, valid: false, code: result.code, count: result.count, tooSmall: false, guideXs: snapped.guideXs, guideYs: snapped.guideYs };
};
