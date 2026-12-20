// src/components/scene/openingGeometry.test.ts
// 문·창문을 그릴 좌표(경첩, 열린 문짝 끝, 호의 방향)가 네 벽 모두에서 맞게 계산되는지 검사
import { describe, it, expect } from 'vitest';
import { getOpeningGeometry } from './openingGeometry';
import { getDoorSwingRect } from '../../domain/room';
import { makeOpening } from '../../domain/testFactories';

const room = { width: 400, depth: 300 };

describe('getOpeningGeometry - 문 (방 400×300, 위치 50, 너비 90)', () => {
    it('아래 벽, 경첩 시작: 경첩 (50,300), 열린 문짝 끝 (50,210), 호 끝 (140,300), 시계 방향', () => {
        const geometry = getOpeningGeometry(room, makeOpening({ wall: 'bottom', hinge: 'start' }));

        expect(geometry).toMatchObject({
            start: { x: 50, y: 300 },
            end: { x: 140, y: 300 },
            hinge: { x: 50, y: 300 },
            leafEnd: { x: 50, y: 210 },
            arcEnd: { x: 140, y: 300 },
            sweep: 1,
        });
    });

    it('아래 벽, 경첩 끝: 경첩 (140,300), 열린 문짝 끝 (140,210), 호 끝 (50,300), 반시계 방향', () => {
        const geometry = getOpeningGeometry(room, makeOpening({ wall: 'bottom', hinge: 'end' }));

        expect(geometry).toMatchObject({
            hinge: { x: 140, y: 300 },
            leafEnd: { x: 140, y: 210 },
            arcEnd: { x: 50, y: 300 },
            sweep: 0,
        });
    });

    it('위 벽, 경첩 시작: 경첩 (50,0), 열린 문짝 끝 (50,90), 호 끝 (140,0), 반시계 방향', () => {
        const geometry = getOpeningGeometry(room, makeOpening({ wall: 'top', hinge: 'start' }));

        expect(geometry).toMatchObject({
            hinge: { x: 50, y: 0 },
            leafEnd: { x: 50, y: 90 },
            arcEnd: { x: 140, y: 0 },
            sweep: 0,
        });
    });

    it('왼쪽 벽, 경첩 시작: 경첩 (0,50), 열린 문짝 끝 (90,50), 호 끝 (0,140), 시계 방향', () => {
        const geometry = getOpeningGeometry(room, makeOpening({ wall: 'left', hinge: 'start' }));

        expect(geometry).toMatchObject({
            hinge: { x: 0, y: 50 },
            leafEnd: { x: 90, y: 50 },
            arcEnd: { x: 0, y: 140 },
            sweep: 1,
        });
    });

    it('오른쪽 벽, 경첩 시작: 경첩 (400,50), 열린 문짝 끝 (310,50), 호 끝 (400,140), 반시계 방향', () => {
        const geometry = getOpeningGeometry(room, makeOpening({ wall: 'right', hinge: 'start' }));

        expect(geometry).toMatchObject({
            hinge: { x: 400, y: 50 },
            leafEnd: { x: 310, y: 50 },
            arcEnd: { x: 400, y: 140 },
            sweep: 0,
        });
    });

    it('열린 문짝은 항상 방 안쪽을 향하고, 호는 경첩에서 너비만큼 떨어진 두 점을 잇는다', () => {
        for (const wall of ['top', 'right', 'bottom', 'left'] as const) {
            for (const hinge of ['start', 'end'] as const) {
                const g = getOpeningGeometry(room, makeOpening({ wall, hinge }));
                const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
                    Math.hypot(a.x - b.x, a.y - b.y);

                expect(distance(g.hinge, g.leafEnd)).toBeCloseTo(90);
                expect(distance(g.hinge, g.arcEnd)).toBeCloseTo(90);
                // 열린 문짝 끝이 방 안에 있다
                expect(g.leafEnd.x).toBeGreaterThanOrEqual(0);
                expect(g.leafEnd.x).toBeLessThanOrEqual(400);
                expect(g.leafEnd.y).toBeGreaterThanOrEqual(0);
                expect(g.leafEnd.y).toBeLessThanOrEqual(300);
            }
        }
    });
});

describe('getOpeningGeometry - 문 열림 영역', () => {
    it('도메인의 getDoorSwingRect와 같은 영역을 돌려준다 (그림과 규칙이 어긋나지 않도록)', () => {
        for (const wall of ['top', 'right', 'bottom', 'left'] as const) {
            const opening = makeOpening({ wall, offset: 50, width: 90 });
            expect(getOpeningGeometry(room, opening).swingRect).toEqual(getDoorSwingRect(room, opening));
        }
    });
});

describe('getOpeningGeometry - 창문', () => {
    it('벽 위의 시작점과 끝점이 개구부 구간과 같다', () => {
        const geometry = getOpeningGeometry(room, makeOpening({ kind: 'window', wall: 'top', offset: 105, width: 150 }));

        expect(geometry.start).toEqual({ x: 105, y: 0 });
        expect(geometry.end).toEqual({ x: 255, y: 0 });
    });
});
