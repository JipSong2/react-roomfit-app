// src/domain/viewport.test.ts
// 화면 맞춤, 커서 기준 확대·축소, 좌표 변환이 맞게 계산되는지 검사
import { describe, it, expect } from 'vitest';
import {
    clampScale,
    computeFit,
    zoomAt,
    panBy,
    screenToWorld,
    worldToScreen,
    getWheelZoomFactor,
} from './viewport';
import type { ViewState } from './viewport';
import { SCALE_MAX, SCALE_MIN } from './constants';

describe('clampScale', () => {
    it('범위 안의 값은 그대로, 밖의 값은 한계로 맞춘다', () => {
        expect(clampScale(1)).toBe(1);
        expect(clampScale(0.001)).toBe(SCALE_MIN);
        expect(clampScale(100)).toBe(SCALE_MAX);
    });
});

describe('computeFit', () => {
    const room = { width: 400, depth: 300 };

    it('가로·세로 중 더 빡빡한 쪽에 맞춰 배율을 정한다 (여백 60px)', () => {
        // (1000-120)/400 = 2.2, (700-120)/300 = 1.9333 -> 세로에 맞춤
        const view = computeFit(room, { width: 1000, height: 700 });

        expect(view.scale).toBeCloseTo(1.9333, 3);
    });

    it('방이 캔버스 가운데에 놓인다', () => {
        const size = { width: 1000, height: 700 };
        const view = computeFit(room, size);
        const roomCenterOnScreen = worldToScreen(view, { x: 200, y: 150 });

        expect(roomCenterOnScreen.x).toBeCloseTo(500);
        expect(roomCenterOnScreen.y).toBeCloseTo(350);
    });

    it('큰 방도 캔버스 안에 들어온다 (2000×2000)', () => {
        const view = computeFit({ width: 2000, depth: 2000 }, { width: 1000, height: 700 });
        const bottomRight = worldToScreen(view, { x: 2000, y: 2000 });

        expect(view.scale).toBeCloseTo(0.29, 2);
        expect(bottomRight.x).toBeLessThanOrEqual(1000);
        expect(bottomRight.y).toBeLessThanOrEqual(700);
    });

    it('작은 방은 최대 배율(3)까지만 확대한다', () => {
        expect(computeFit({ width: 100, depth: 100 }, { width: 4000, height: 4000 }).scale).toBe(SCALE_MAX);
    });

    it('캔버스가 여백보다 작아도 오류 없이 최소 배율로 맞춘다', () => {
        const view = computeFit(room, { width: 100, height: 100 });
        expect(view.scale).toBe(SCALE_MIN);
        expect(Number.isFinite(view.panX)).toBe(true);
    });
});

describe('zoomAt', () => {
    const view: ViewState = { scale: 1, panX: 100, panY: 50 };

    it('커서(anchor) 아래의 점은 확대·축소 뒤에도 같은 자리에 있다', () => {
        const anchor = { x: 300, y: 200 };
        const before = screenToWorld(view, anchor);

        for (const factor of [2, 0.5, 1.1, 1 / 1.1]) {
            const after = zoomAt(view, factor, anchor);
            const worldUnderCursor = screenToWorld(after, anchor);

            expect(worldUnderCursor.x).toBeCloseTo(before.x);
            expect(worldUnderCursor.y).toBeCloseTo(before.y);
        }
    });

    it('배율이 factor만큼 바뀐다', () => {
        expect(zoomAt(view, 2, { x: 0, y: 0 }).scale).toBe(2);
        expect(zoomAt(view, 0.5, { x: 0, y: 0 }).scale).toBe(0.5);
    });

    it('한계에 걸려 배율이 바뀌지 않으면 같은 객체를 돌려준다', () => {
        const atMax: ViewState = { scale: SCALE_MAX, panX: 0, panY: 0 };
        const atMin: ViewState = { scale: SCALE_MIN, panX: 0, panY: 0 };

        expect(zoomAt(atMax, 2, { x: 10, y: 10 })).toBe(atMax);
        expect(zoomAt(atMin, 0.5, { x: 10, y: 10 })).toBe(atMin);
    });

    it('한계를 넘는 요청은 한계까지만 확대한다', () => {
        expect(zoomAt({ scale: 2, panX: 0, panY: 0 }, 100, { x: 0, y: 0 }).scale).toBe(SCALE_MAX);
    });
});

describe('panBy / 좌표 변환', () => {
    it('panBy는 이동값만 더한다', () => {
        expect(panBy({ scale: 2, panX: 10, panY: 20 }, 5, -7)).toEqual({ scale: 2, panX: 15, panY: 13 });
    });

    it('screenToWorld와 worldToScreen은 서로 반대 변환이다', () => {
        const view: ViewState = { scale: 1.7, panX: 123, panY: -45 };
        const point = { x: 321, y: 87 };

        const roundTrip = screenToWorld(view, worldToScreen(view, point));
        expect(roundTrip.x).toBeCloseTo(point.x);
        expect(roundTrip.y).toBeCloseTo(point.y);
    });

    it('방 원점(0,0)은 이동값 위치에 놓인다', () => {
        expect(worldToScreen({ scale: 2, panX: 40, panY: 30 }, { x: 0, y: 0 })).toEqual({ x: 40, y: 30 });
    });

    it('cm 좌표에 배율을 곱해 화면 좌표가 된다', () => {
        expect(worldToScreen({ scale: 2, panX: 40, panY: 30 }, { x: 100, y: 50 })).toEqual({ x: 240, y: 130 });
    });
});

describe('getWheelZoomFactor', () => {
    it('휠 한 칸(100)은 ×1.1, 반대 방향은 ÷1.1', () => {
        expect(getWheelZoomFactor(-100)).toBeCloseTo(1.1);
        expect(getWheelZoomFactor(100)).toBeCloseTo(1 / 1.1);
    });

    it('움직임이 없으면 1', () => {
        expect(getWheelZoomFactor(0)).toBe(1);
    });

    it('작은 값(터치패드)은 비례해서 조금만 변한다', () => {
        const small = getWheelZoomFactor(-10);
        expect(small).toBeGreaterThan(1);
        expect(small).toBeLessThan(1.02);
    });

    it('한 번에 최대 3칸까지만 반영한다', () => {
        expect(getWheelZoomFactor(-100000)).toBeCloseTo(Math.pow(1.1, 3));
        expect(getWheelZoomFactor(100000)).toBeCloseTo(Math.pow(1.1, -3));
    });

    it('줄 단위(deltaMode 1) 값도 처리한다', () => {
        expect(getWheelZoomFactor(-3, 1)).toBeGreaterThan(1);
    });
});
