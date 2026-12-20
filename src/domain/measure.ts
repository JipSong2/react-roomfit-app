// src/domain/measure.ts
// 주요 기능: 가구(점유 영역)에서 방의 네 벽까지의 거리 계산
// 적용 개념: 순수 함수
// 상호작용 연계: 에디터에서 가구를 선택하거나 드래그할 때 '벽까지 거리' 표시(DistanceGuides)에 사용. (FR-PLC-14)
//               표시 대상은 방의 벽뿐이며, 다른 가구나 구역까지의 거리는 계산하지 않음.

import type { Rect, RoomSpec } from '../types/domain';

export interface WallDistances {
    top: number; // 위쪽 벽까지 (cm)
    right: number;
    bottom: number;
    left: number;
}

// 예) 방 400×300, 가구 (50,20,100,60) -> top 20, left 50, right 250, bottom 220. 벽에 붙어 있으면 0
export const getWallDistances = (
    room: Pick<RoomSpec, 'width' | 'depth'>,
    rect: Rect
): WallDistances => ({
    top: rect.y,
    left: rect.x,
    right: room.width - (rect.x + rect.width),
    bottom: room.depth - (rect.y + rect.depth),
});
