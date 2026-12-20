// src/domain/viewport.ts
// 주요 기능: 에디터 화면의 확대/이동(뷰포트) 계산 - 화면 맞춤, 커서 기준 확대·축소, 이동, 화면 좌표 ↔ cm 좌표 변환
// 적용 개념: 순수 함수, 좌표 변환(아핀 변환), 값 범위 제한(clamp)
// 상호작용 연계: hooks/useViewport.ts가 이 계산으로 확대·이동 상태를 관리하고, 캔버스와 도구 모음이 사용.
//               저장하지 않는 값이며, 데이터는 항상 cm 좌표로만 저장함 (프로젝트_설계서.md 5.2절)
//
// [변환 공식]  화면 = 이동(pan) + cm × 배율(scale)
//   screenX = panX + worldX * scale        worldX = (screenX - panX) / scale
// 화면 좌표는 캔버스 요소의 '왼쪽 위'를 (0,0)으로 한 px 좌표

import type { Point, RoomSpec } from '../types/domain';
import { FIT_PADDING_PX, SCALE_MAX, SCALE_MIN } from './constants';

export interface ViewState {
    scale: number; // 1cm가 몇 px인지
    panX: number; // 방 원점(0,0)이 화면에서 놓이는 위치 (px)
    panY: number;
}

export interface ViewSize {
    width: number; // 캔버스 영역 크기 (px)
    height: number;
}

export const clampScale = (scale: number): number => Math.min(SCALE_MAX, Math.max(SCALE_MIN, scale));

// 화면 맞춤: 방 전체가 여백(padding)을 두고 보이도록 배율을 정하고, 방을 가운데에 놓음
export const computeFit = (
    room: Pick<RoomSpec, 'width' | 'depth'>,
    viewSize: ViewSize,
    padding: number = FIT_PADDING_PX
): ViewState => {
    const availableWidth = Math.max(viewSize.width - padding * 2, 1);
    const availableHeight = Math.max(viewSize.height - padding * 2, 1);
    const scale = clampScale(Math.min(availableWidth / room.width, availableHeight / room.depth));

    return {
        scale,
        panX: (viewSize.width - room.width * scale) / 2,
        panY: (viewSize.height - room.depth * scale) / 2,
    };
};

// anchor(화면 좌표) 아래에 있는 점이 확대·축소 뒤에도 같은 자리에 머물도록 이동값을 보정
// 배율이 한계(SCALE_MIN/MAX)에 걸려 바뀌지 않으면 같은 객체를 돌려줌
export const zoomAt = (view: ViewState, factor: number, anchor: Point): ViewState => {
    const scale = clampScale(view.scale * factor);
    if (scale === view.scale) return view;

    const ratio = scale / view.scale;
    return {
        scale,
        panX: anchor.x - (anchor.x - view.panX) * ratio,
        panY: anchor.y - (anchor.y - view.panY) * ratio,
    };
};

export const panBy = (view: ViewState, dx: number, dy: number): ViewState => ({
    ...view,
    panX: view.panX + dx,
    panY: view.panY + dy,
});

export const screenToWorld = (view: ViewState, point: Point): Point => ({
    x: (point.x - view.panX) / view.scale,
    y: (point.y - view.panY) / view.scale,
});

export const worldToScreen = (view: ViewState, point: Point): Point => ({
    x: view.panX + point.x * view.scale,
    y: view.panY + point.y * view.scale,
});

// 마우스 휠 한 번(보통 deltaY 100)에 ×1.1. 위로 굴리면(deltaY < 0) 확대. 터치패드의 작은 값은 비례해서 조금만 변하고,
// 한 번에 최대 3칸까지만 반영. deltaMode: 0 = 픽셀, 1 = 줄(일부 브라우저), 2 = 페이지
export const getWheelZoomFactor = (deltaY: number, deltaMode: number = 0): number => {
    const pixels = deltaMode === 1 ? deltaY * 33 : deltaMode === 2 ? deltaY * 800 : deltaY;
    const notches = Math.max(-3, Math.min(3, pixels / 100));
    return Math.pow(1.1, -notches);
};
