// src/domain/placement.ts
// 주요 기능: 가구를 그 자리에 놓을 수 있는지 판정, 빈 자리 찾기, 전체 배치 검사, 방 크기 변경 가능 여부 검사
// 적용 개념: 순수 함수, 규칙 판정 (우선순위가 있는 검사)
// 상호작용 연계: commands.ts(가구 추가·이동·회전), 드래그 훅(유효/무효 표시), 복제, 템플릿·JSON 검증(schema.ts)에서 사용.
//
// [배치 규칙 - 요구사항_명세서.md FR-PLC-03~05]
//   1) 점유 영역 전체가 방 안에 있어야 함 (경계 접촉 허용)                     -> 위반: out-of-room
//   2) 배치 불가 구역·문 열림 영역과 면적이 겹치면 안 됨 (겹침 허용 가구도 예외 없음) -> 위반: hits-blocked
//   3) 다른 가구와 겹치면 안 됨. 단, 둘 중 하나라도 '겹침 허용 가구'(러그)면 겹쳐도 됨  -> 위반: overlaps-item
//   ※ 위반이 여러 개면 위 번호 순서대로 먼저 걸린 것을 이유로 돌려줌
//   ※ 변이 맞닿기만 하는 것(겹치는 면적 0)은 겹침이 아님

import type { PlacedItem, Point, Rect, RoomSpec, Size } from '../types/domain';
import { FREE_SPOT_MIN_STEP, ROOM_MAX, ROOM_MIN } from './constants';
import { getFootprint } from './footprint';
import { clampRectIntoRect, rectContains, rectsOverlap } from './geometry';
import { findRoomSpecIssues, getBlockedRects, getRoomRect } from './room';

export type PlacementReason = 'out-of-room' | 'hits-blocked' | 'overlaps-item';

export type PlacementResult =
    | { ok: true }
    | { ok: false; reason: PlacementReason; conflictIds: string[] };

export interface PlacementContext {
    room: RoomSpec;
    items: PlacedItem[]; // 현재 방에 놓인 모든 가구
    ignoreId?: string; // 검사에서 제외할 가구 id (자기 자신을 옮기거나 돌려 볼 때)
}

// 같은 방·같은 가구들에 대해 여러 번 검사할 때, 매번 다시 계산하지 않도록 미리 준비해 둔 값
interface Prepared {
    roomRect: Rect;
    blocked: Rect[];
    others: { id: string; rect: Rect; allowOverlap: boolean }[];
}

const prepare = (room: RoomSpec, items: PlacedItem[]): Prepared => ({
    roomRect: getRoomRect(room),
    blocked: getBlockedRects(room),
    others: items.map(item => ({
        id: item.id,
        rect: getFootprint(item),
        allowOverlap: item.allowOverlap,
    })),
});

// 실제 판정 (위 세 가지 규칙을 순서대로 검사)
const evaluate = (
    rect: Rect,
    allowOverlap: boolean,
    prepared: Prepared,
    ignoreId?: string
): PlacementResult => {
    if (!rectContains(prepared.roomRect, rect)) {
        return { ok: false, reason: 'out-of-room', conflictIds: [] };
    }

    if (prepared.blocked.some(blocked => rectsOverlap(rect, blocked))) {
        return { ok: false, reason: 'hits-blocked', conflictIds: [] };
    }

    // 내가 겹침 허용 가구면 다른 가구와는 겹쳐도 되므로 검사하지 않음
    if (!allowOverlap) {
        const conflictIds = prepared.others
            .filter(
                other =>
                    other.id !== ignoreId && !other.allowOverlap && rectsOverlap(rect, other.rect)
            )
            .map(other => other.id);

        if (conflictIds.length > 0) {
            return { ok: false, reason: 'overlaps-item', conflictIds };
        }
    }

    return { ok: true };
};

// 사용 예시: checkPlacement({ x: 0, y: 0, width: 100, depth: 50 }, false, { room, items })
export const checkPlacement = (
    rect: Rect,
    allowOverlap: boolean,
    ctx: PlacementContext
): PlacementResult => evaluate(rect, allowOverlap, prepare(ctx.room, ctx.items), ctx.ignoreId);

// 이미 만들어진 가구(PlacedItem)를 현재 위치·회전 그대로 놓을 수 있는지 (자기 자신은 제외하고 검사)
export const checkItemPlacement = (item: PlacedItem, ctx: PlacementContext): PlacementResult =>
    checkPlacement(getFootprint(item), item.allowOverlap, { ...ctx, ignoreId: item.id });

// 일정 간격으로 0부터 max까지의 위치 목록 (끝값 max도 반드시 포함: 벽에 딱 붙는 자리)
const axisPositions = (max: number, step: number): number[] => {
    const positions: number[] = [];
    for (let value = 0; value <= max; value += step) positions.push(value);
    if (positions[positions.length - 1] !== max) positions.push(max);
    return positions;
};

// 크기가 size인 가구를 놓을 수 있는 빈 자리의 '왼쪽 위 좌표'를 찾음 (없으면 null)
//   - preferredCenter(기본: 방 중심)에 가장 가까운 자리를 우선
//   - 후보: 일정 간격(step)의 격자 위치 + preferredCenter에 딱 맞춘 위치(방 안으로 보정)
//   - 거리가 같으면 y가 작은 쪽, 그다음 x가 작은 쪽 -> 같은 입력이면 항상 같은 결과
//   - step의 기본값은 FREE_SPOT_MIN_STEP(10cm). 호출하는 쪽에서 max(격자 간격, 10)을 넘겨 줄 수 있음
export const findFreeSpot = (
    size: Size,
    allowOverlap: boolean,
    ctx: PlacementContext,
    preferredCenter?: Point,
    step: number = FREE_SPOT_MIN_STEP
): Point | null => {
    const { room } = ctx;
    if (size.width > room.width || size.depth > room.depth) return null;

    const center: Point = preferredCenter ?? { x: room.width / 2, y: room.depth / 2 };
    const roomRect = getRoomRect(room);

    // 선호 위치에 딱 맞춘 후보 (소수가 나오면 반올림 후 방 안으로 보정)
    const ideal = clampRectIntoRect(
        {
            x: Math.round(center.x - size.width / 2) || 0,
            y: Math.round(center.y - size.depth / 2) || 0,
            width: size.width,
            depth: size.depth,
        },
        roomRect
    );

    const candidates: Point[] = [{ x: ideal.x, y: ideal.y }];
    for (const y of axisPositions(room.depth - size.depth, step)) {
        for (const x of axisPositions(room.width - size.width, step)) {
            candidates.push({ x, y });
        }
    }

    // 선호 중심에 가까운 순서로 정렬 (동점이면 y, x가 작은 순)
    const distance = (p: Point): number =>
        (p.x + size.width / 2 - center.x) ** 2 + (p.y + size.depth / 2 - center.y) ** 2;
    candidates.sort((a, b) => distance(a) - distance(b) || a.y - b.y || a.x - b.x);

    const prepared = prepare(room, ctx.items);
    for (const candidate of candidates) {
        const rect: Rect = { ...candidate, ...size };
        if (evaluate(rect, allowOverlap, prepared, ctx.ignoreId).ok) return candidate;
    }

    return null;
};

export interface LayoutViolation {
    itemId: string;
    reason: PlacementReason;
}

// 방 전체의 배치가 규칙을 지키는지 검사해서, 위반한 가구 목록을 돌려줌 (정상이면 빈 배열)
// 사용처: 시작 템플릿 검증, JSON 불러오기 검증, 방 크기 변경 가능 여부 검사
export const findLayoutViolations = (room: RoomSpec, items: PlacedItem[]): LayoutViolation[] => {
    const prepared = prepare(room, items);
    const violations: LayoutViolation[] = [];

    for (const item of items) {
        const result = evaluate(getFootprint(item), item.allowOverlap, prepared, item.id);
        if (!result.ok) violations.push({ itemId: item.id, reason: result.reason });
    }

    return violations;
};

// ─────────────────────────────────────────────
// 방 크기 변경 가능 여부
// ─────────────────────────────────────────────
// invalid-size: 새 크기가 허용 범위(100~2000cm 정수)를 벗어남
// conflict: 새 크기에서 구역·개구부·가구가 규칙을 위반함 (violationCount = 문제가 된 항목 수)
export type ResizeCheck =
    | { ok: true }
    | { ok: false; reason: 'invalid-size' | 'conflict'; violationCount: number };

// 방 크기를 바꾼다고 가정하고 모든 항목을 다시 검사함 (왼쪽 위 모서리는 고정)
// ※ 오른쪽·아래 벽에 있는 문의 열림 영역은 방 크기에 따라 위치가 바뀌므로, 가구와 부딪히는지 반드시 다시 확인해야 함
export const checkRoomResize = (
    room: RoomSpec,
    items: PlacedItem[],
    newWidth: number,
    newDepth: number
): ResizeCheck => {
    const isValid = (value: number): boolean =>
        Number.isInteger(value) && value >= ROOM_MIN && value <= ROOM_MAX;

    if (!isValid(newWidth) || !isValid(newDepth)) {
        return { ok: false, reason: 'invalid-size', violationCount: 0 };
    }

    const resized: RoomSpec = { ...room, width: newWidth, depth: newDepth };

    // 문제가 된 구역·개구부·가구의 id를 모아서 개수를 셈 (한 항목이 여러 번 걸려도 1개로 계산)
    const affected = new Set<string>();
    findRoomSpecIssues(resized).forEach(issue => issue.ids.forEach(id => affected.add(id)));
    findLayoutViolations(resized, items).forEach(violation => affected.add(violation.itemId));

    if (affected.size === 0) return { ok: true };
    return { ok: false, reason: 'conflict', violationCount: affected.size };
};
