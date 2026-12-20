// src/domain/snap.ts
// 주요 기능: 드래그 중인 가구의 위치를 벽·구역·다른 가구의 가장자리, 또는 격자에 맞춰 줌 (스냅)
// 적용 개념: 순수 함수, 가장 가까운 대상 찾기
// 상호작용 연계: 드래그 훅(useItemDrag)이 위치를 정하는 과정에서 사용. 구역 그리기·이동에도 같은 방식으로 재사용.
//
// [규칙 - 요구사항_명세서.md FR-PLC-06·07]
//   - 가장자리 자석: 가구의 '왼쪽/오른쪽(위쪽/아래쪽)' 변이 맞출 대상선에 threshold 이내로 가까우면 그 선에 딱 붙음
//   - 격자 스냅: 가장자리 자석이 일어나지 않은 축에서만 위치(왼쪽·위쪽 변)를 격자 간격으로 반올림
//   - 가장자리 자석이 격자보다 우선, x축과 y축은 서로 독립적으로 처리
//   - 동점이면 맞출 대상 목록에서 앞선 것(좌표가 작은 쪽)을 고름 -> 같은 입력엔 항상 같은 결과
//   - threshold는 'cm' 단위. 화면 px 기준 임계값을 쓰려면 호출하는 쪽에서 SNAP_THRESHOLD_PX / scale 로 환산해서 넘김

import type { PlacedItem, Rect, RoomSpec } from '../types/domain';
import { getFootprint } from './footprint';
import { getBlockedRects } from './room';

export interface SnapTargets {
    xs: number[]; // 맞출 수 있는 세로선의 x 좌표 (cm)
    ys: number[]; // 맞출 수 있는 가로선의 y 좌표 (cm)
}

export interface SnapOptions {
    threshold: number; // 이 거리(cm) 이내면 가장자리에 붙음
    grid: number | null; // 격자 간격(cm). null이면 격자 스냅 안 함
    edgeSnap: boolean; // 가장자리 자석 사용 여부
}

export interface SnapResult {
    rect: Rect; // 스냅이 적용된 사각형 (크기는 그대로)
    guideXs: number[]; // 붙은 세로선 좌표 (가이드선 표시용, 없으면 빈 배열)
    guideYs: number[]; // 붙은 가로선 좌표
}

const uniqueSorted = (values: number[]): number[] =>
    Array.from(new Set(values)).sort((a, b) => a - b);

// 맞출 수 있는 선들을 모음: 방의 벽, 막힌 영역(구역·문 열림)의 가장자리, 다른 가구의 가장자리
// movingId: 지금 옮기고 있는 가구는 자기 자신에게 붙지 않도록 제외
export const buildSnapTargets = (
    room: RoomSpec,
    items: PlacedItem[],
    movingId?: string
): SnapTargets => {
    const rects: Rect[] = [
        ...getBlockedRects(room),
        ...items.filter(item => item.id !== movingId).map(getFootprint),
    ];

    return {
        xs: uniqueSorted([0, room.width, ...rects.flatMap(r => [r.x, r.x + r.width])]),
        ys: uniqueSorted([0, room.depth, ...rects.flatMap(r => [r.y, r.y + r.depth])]),
    };
};

interface AxisSnap {
    value: number; // 스냅 후의 시작 위치 (x 또는 y)
    guide: number | null; // 붙은 선의 좌표 (없으면 null)
}

// 한 축(x 또는 y)에 대한 스냅. start = 가구 왼쪽(위쪽) 변, size = 그 축 방향 길이
const snapAxis = (start: number, size: number, targets: number[], options: SnapOptions): AxisSnap => {
    if (options.edgeSnap) {
        let bestGap = Infinity;
        let bestValue = start;
        let bestGuide: number | null = null;

        for (const target of targets) {
            // 왼쪽(위쪽) 변을 target에 맞추는 경우
            const startGap = Math.abs(target - start);
            if (startGap <= options.threshold && startGap < bestGap) {
                bestGap = startGap;
                bestValue = target;
                bestGuide = target;
            }

            // 오른쪽(아래쪽) 변을 target에 맞추는 경우
            const endGap = Math.abs(target - (start + size));
            if (endGap <= options.threshold && endGap < bestGap) {
                bestGap = endGap;
                bestValue = target - size;
                bestGuide = target;
            }
        }

        if (bestGuide !== null) return { value: bestValue, guide: bestGuide };
    }

    // 가장자리에 붙지 않았으면 격자에 맞춤 (|| 0 은 -0이 되는 것을 막기 위함)
    if (options.grid !== null && options.grid > 0) {
        return { value: Math.round(start / options.grid) * options.grid || 0, guide: null };
    }

    return { value: start, guide: null };
};

// 사용 예시: snapRect(rect, targets, { threshold: 10, grid: 10, edgeSnap: true })
export const snapRect = (rect: Rect, targets: SnapTargets, options: SnapOptions): SnapResult => {
    const x = snapAxis(rect.x, rect.width, targets.xs, options);
    const y = snapAxis(rect.y, rect.depth, targets.ys, options);

    return {
        rect: { ...rect, x: x.value, y: y.value },
        guideXs: x.guide === null ? [] : [x.guide],
        guideYs: y.guide === null ? [] : [y.guide],
    };
};
