// src/domain/drag.ts
// 주요 기능: 가구를 끄는 동안의 '위치 결정' 계산 - 포인터 좌표 → 정수화 → 방 안 가두기 → 스냅 → 다시 가두기 → 배치 판정
//           + 카탈로그에서 끌어다 놓을 때(드롭)의 위치 + 키보드로 움직일 때의 이동 간격
// 적용 개념: 순수 함수, 파이프라인(단계별 변환), 화면 px 기준 임계값을 cm로 환산
// 상호작용 연계: hooks/useItemDrag.ts가 포인터가 움직일 때마다 computeDragPreview를 호출해 고스트(유효/무효), 가이드선, 벽 거리를 그림.
//               규칙 판정은 placement.ts의 checkPlacement를 그대로 사용 (프로젝트_설계서.md 7.6절, 원칙 P-4).
//
// [파이프라인]
//   raw     = 포인터 월드 좌표 - 잡은 위치 오프셋  (정수로 반올림)
//   clamped = 방 안으로 가둠                         (벽 밖으로 못 나가게)
//   snapped = 가장자리 자석 > 격자 스냅               (축마다 독립, 임계값 = SNAP_THRESHOLD_PX / scale)
//   final   = 방 안으로 다시 가둠                     (격자 반올림으로 벗어났을 수 있음)
//   result  = checkPlacement(final)                  (놓을 수 있으면 valid, 아니면 이유와 함께 무효)

import type { EditorDoc, PlacedItem, Point, Rect } from '../types/domain';
import { SNAP_THRESHOLD_PX } from './constants';
import { getFootprintSize } from './footprint';
import { clampRectIntoRect } from './geometry';
import { checkPlacement } from './placement';
import type { PlacementReason } from './placement';
import { getRoomRect } from './room';
import { snapRect } from './snap';
import type { SnapTargets } from './snap';

export interface DragSettings {
    scale: number; // 현재 화면 배율 (1cm = 몇 px). 가장자리 자석의 임계값을 cm로 바꾸는 데 사용
    grid: number | null; // 격자 간격(cm). null이면 격자 스냅 안 함
    edgeSnap: boolean;
}

export interface DragPreview {
    rect: Rect; // 놓일 위치 (점유 영역)
    valid: boolean;
    reason: PlacementReason | null; // 무효일 때 이유
    guideXs: number[]; // 붙은 세로선 좌표 (가이드선)
    guideYs: number[];
}

// -0이 되지 않게 정수로 반올림
const toInt = (value: number): number => Math.round(value) || 0;

// 드래그를 시작할 때: 포인터가 가구 왼쪽 위에서 얼마나 떨어진 곳을 잡았는지
export const getGrabOffset = (item: Pick<PlacedItem, 'x' | 'y'>, pointer: Point): Point => ({
    x: pointer.x - item.x,
    y: pointer.y - item.y,
});

// 사용 예시: computeDragPreview(item, 월드좌표, 잡은오프셋, doc, buildSnapTargets(doc.room, doc.items, item.id), { scale: 2, grid: 10, edgeSnap: true })
export const computeDragPreview = (
    item: PlacedItem,
    pointer: Point,
    grabOffset: Point,
    doc: EditorDoc,
    targets: SnapTargets,
    settings: DragSettings
): DragPreview => {
    const roomRect = getRoomRect(doc.room);
    const size = getFootprintSize(item);

    const raw: Rect = {
        x: toInt(pointer.x - grabOffset.x),
        y: toInt(pointer.y - grabOffset.y),
        ...size,
    };
    const clamped = clampRectIntoRect(raw, roomRect);

    const snapped = snapRect(clamped, targets, {
        threshold: SNAP_THRESHOLD_PX / settings.scale,
        grid: settings.grid,
        edgeSnap: settings.edgeSnap,
    });
    const rect = clampRectIntoRect(snapped.rect, roomRect);

    const result = checkPlacement(rect, item.allowOverlap, { room: doc.room, items: doc.items, ignoreId: item.id });

    return {
        rect,
        valid: result.ok,
        reason: result.ok ? null : result.reason,
        guideXs: snapped.guideXs,
        guideYs: snapped.guideYs,
    };
};

// 카탈로그 카드를 캔버스에 끌어다 놓을 때: 놓은 위치(pointer)가 가구의 '중심'이 됨 (FR-PLC-17)
//   - 포인터가 방 밖이면 가까운 자리로 보내지 않고 무효로 처리함 (방 안으로 끌어다 놓아야 함)
//   - 방 안이면 드래그 이동과 같은 파이프라인(가두기 -> 스냅 -> 판정)을 씀. item은 아직 방에 없는 임시 가구(예: id '__new__')
export const computeCatalogDropPreview = (
    item: PlacedItem,
    pointer: Point,
    doc: EditorDoc,
    targets: SnapTargets,
    settings: DragSettings
): DragPreview => {
    const size = getFootprintSize(item);
    const roomRect = getRoomRect(doc.room);
    const isInside =
        pointer.x >= roomRect.x &&
        pointer.y >= roomRect.y &&
        pointer.x <= roomRect.x + roomRect.width &&
        pointer.y <= roomRect.y + roomRect.depth;

    if (!isInside) {
        return {
            rect: { x: toInt(pointer.x - size.width / 2), y: toInt(pointer.y - size.depth / 2), ...size },
            valid: false,
            reason: 'out-of-room',
            guideXs: [],
            guideYs: [],
        };
    }

    return computeDragPreview(item, pointer, { x: size.width / 2, y: size.depth / 2 }, doc, targets, settings);
};

// 방향키 한 번에 움직이는 거리(cm): Shift면 1cm, 아니면 격자 간격(격자가 꺼져 있으면 1cm)
export const getKeyboardStep = (grid: number | null, shift: boolean): number =>
    shift || grid === null || grid <= 0 ? 1 : grid;
