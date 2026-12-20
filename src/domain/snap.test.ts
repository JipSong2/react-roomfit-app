// src/domain/snap.test.ts
// 스냅(가장자리 자석, 격자)과 맞출 대상선 만들기가 의도대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import { buildSnapTargets, snapRect } from './snap';
import type { SnapOptions } from './snap';
import { makeRoom, makeItem, makeObstacle, makeOpening, rect } from './testFactories';

describe('buildSnapTargets', () => {
    it('빈 방이면 벽(0과 방 크기)만 대상이다', () => {
        expect(buildSnapTargets(makeRoom(), [])).toEqual({ xs: [0, 400], ys: [0, 300] });
    });

    it('배치 불가 구역의 가장자리가 대상에 들어간다', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ x: 300, y: 200, width: 100, depth: 100 })] });
        expect(buildSnapTargets(room, [])).toEqual({ xs: [0, 300, 400], ys: [0, 200, 300] });
    });

    it('문 열림 영역의 가장자리가 대상에 들어가고, 창문은 들어가지 않는다', () => {
        const withDoor = makeRoom({ openings: [makeOpening({ wall: 'bottom', offset: 50, width: 90 })] });
        const withWindow = makeRoom({
            openings: [makeOpening({ kind: 'window', wall: 'bottom', offset: 50, width: 90 })],
        });
        expect(buildSnapTargets(withDoor, [])).toEqual({ xs: [0, 50, 140, 400], ys: [0, 210, 300] });
        expect(buildSnapTargets(withWindow, [])).toEqual({ xs: [0, 400], ys: [0, 300] });
    });

    it('다른 가구의 가장자리가 대상에 들어가고, 옮기는 가구 자신은 제외한다', () => {
        const items = [
            makeItem({ id: 'a', x: 50, y: 60, width: 100, depth: 40 }),
            makeItem({ id: 'b', x: 200, y: 100, width: 60, depth: 30 }),
        ];
        expect(buildSnapTargets(makeRoom(), items)).toEqual({
            xs: [0, 50, 150, 200, 260, 400],
            ys: [0, 60, 100, 130, 300],
        });
        expect(buildSnapTargets(makeRoom(), items, 'a')).toEqual({ xs: [0, 200, 260, 400], ys: [0, 100, 130, 300] });
    });

    it('회전한 가구는 점유 영역 기준으로 계산한다', () => {
        // 100×50을 90도로 돌리면 점유 50×100
        const items = [makeItem({ id: 'a', x: 10, y: 20, rotation: 90 })];
        expect(buildSnapTargets(makeRoom(), items)).toEqual({ xs: [0, 10, 60, 400], ys: [0, 20, 120, 300] });
    });
});

describe('snapRect - 가장자리 자석', () => {
    const walls = { xs: [0, 400], ys: [0, 300] };
    const edgeOnly: SnapOptions = { threshold: 10, grid: null, edgeSnap: true };

    it('왼쪽 변이 벽 근처(7cm)면 벽에 붙고 가이드선 좌표를 돌려준다', () => {
        const result = snapRect(rect(7, 100, 100, 50), walls, edgeOnly);

        expect(result.rect).toEqual(rect(0, 100, 100, 50));
        expect(result.guideXs).toEqual([0]);
        expect(result.guideYs).toEqual([]);
    });

    it('임계값 경계: 정확히 10cm는 붙고, 11cm는 붙지 않는다', () => {
        expect(snapRect(rect(10, 100, 100, 50), walls, edgeOnly).rect.x).toBe(0);

        const apart = snapRect(rect(11, 100, 100, 50), walls, edgeOnly);
        expect(apart.rect.x).toBe(11);
        expect(apart.guideXs).toEqual([]);
    });

    it('오른쪽 변이 벽 근처면 오른쪽 변이 벽에 맞춰진다', () => {
        // 오른쪽 변 = 293 + 100 = 393 -> 400에 맞춤 -> x = 300
        const result = snapRect(rect(293, 100, 100, 50), walls, edgeOnly);

        expect(result.rect.x).toBe(300);
        expect(result.guideXs).toEqual([400]);
    });

    it('아래쪽 변도 같은 방식으로 붙는다 (y축)', () => {
        const result = snapRect(rect(100, 243, 100, 50), walls, edgeOnly); // 아래쪽 변 293 -> 300

        expect(result.rect.y).toBe(250);
        expect(result.guideYs).toEqual([300]);
    });

    it('대상이 여러 개면 가장 가까운 것을 고른다', () => {
        const targets = { xs: [0, 12, 400], ys: [] };
        expect(snapRect(rect(8, 100, 100, 50), targets, edgeOnly).rect.x).toBe(12);
    });

    it('거리가 같으면 앞선(좌표가 작은) 대상을 고른다', () => {
        const targets = { xs: [0, 20], ys: [] };
        expect(snapRect(rect(10, 100, 100, 50), targets, edgeOnly).rect.x).toBe(0);
    });

    it('왼쪽 변과 오른쪽 변 중 더 가까운 쪽이 이긴다', () => {
        const targets = { xs: [100, 250], ys: [] };
        // x=95 폭 150: 왼쪽 변은 100과 5, 오른쪽 변(245)은 250과 5 -> 동점이므로 앞선 100
        expect(snapRect(rect(95, 0, 150, 50), targets, edgeOnly).rect.x).toBe(100);
        // 폭 152: 오른쪽 변(247)은 250과 3으로 더 가까움 -> x = 250 - 152 = 98
        const closer = snapRect(rect(95, 0, 152, 50), targets, edgeOnly);
        expect(closer.rect.x).toBe(98);
        expect(closer.guideXs).toEqual([250]);
    });

    it('임계값이 소수(화면 px을 cm로 환산한 값)여도 동작한다', () => {
        const options: SnapOptions = { threshold: 10 / 3, grid: null, edgeSnap: true };
        expect(snapRect(rect(3, 100, 100, 50), walls, options).rect.x).toBe(0);
        expect(snapRect(rect(4, 100, 100, 50), walls, options).rect.x).toBe(4);
    });
});

describe('snapRect - 격자 스냅', () => {
    const gridOnly: SnapOptions = { threshold: 10, grid: 10, edgeSnap: false };
    const walls = { xs: [0, 400], ys: [0, 300] };

    it('가까운 격자 위치로 반올림한다 (13 -> 10, 15 -> 20, 25 -> 30)', () => {
        expect(snapRect(rect(13, 24, 100, 50), walls, gridOnly).rect).toEqual(rect(10, 20, 100, 50));
        expect(snapRect(rect(15, 100, 100, 50), walls, gridOnly).rect.x).toBe(20);
        expect(snapRect(rect(100, 25, 100, 50), walls, gridOnly).rect.y).toBe(30);
    });

    it('음수로 살짝 벗어난 값도 -0이 아니라 0이 된다', () => {
        const result = snapRect(rect(-4, 100, 100, 50), walls, gridOnly);
        expect(Object.is(result.rect.x, 0)).toBe(true);
    });

    it('격자 스냅에서는 가이드선이 없다', () => {
        const result = snapRect(rect(13, 24, 100, 50), walls, gridOnly);
        expect(result.guideXs).toEqual([]);
        expect(result.guideYs).toEqual([]);
    });

    it('가장자리 자석이 켜져 있으면 격자보다 우선한다', () => {
        const both: SnapOptions = { threshold: 10, grid: 10, edgeSnap: true };

        // x=7: 벽(0)에 붙는다. 격자라면 10이 됐을 것
        expect(snapRect(rect(7, 100, 100, 50), walls, both).rect.x).toBe(0);
        // x=13: 벽과 10cm보다 멀어 붙지 않으므로 격자(10)에 맞춘다
        expect(snapRect(rect(13, 100, 100, 50), walls, both).rect.x).toBe(10);
    });

    it('가장자리 자석이 꺼져 있으면 벽 근처여도 격자만 적용한다', () => {
        expect(snapRect(rect(7, 100, 100, 50), walls, gridOnly).rect.x).toBe(10);
    });

    it('x축과 y축은 서로 독립적이다 (x는 가장자리, y는 격자)', () => {
        const both: SnapOptions = { threshold: 10, grid: 10, edgeSnap: true };
        const result = snapRect(rect(7, 103, 100, 50), { xs: [0], ys: [] }, both);

        expect(result.rect).toEqual(rect(0, 100, 100, 50));
        expect(result.guideXs).toEqual([0]);
        expect(result.guideYs).toEqual([]);
    });
});

describe('snapRect - 그 밖', () => {
    const walls = { xs: [0, 400], ys: [0, 300] };

    it('격자와 가장자리가 모두 꺼져 있으면 그대로다', () => {
        const result = snapRect(rect(13, 24, 100, 50), walls, { threshold: 10, grid: null, edgeSnap: false });
        expect(result.rect).toEqual(rect(13, 24, 100, 50));
    });

    it('크기는 바꾸지 않고, 입력을 수정하지 않는다', () => {
        const input = rect(7, 5, 120, 60);
        const result = snapRect(input, walls, { threshold: 10, grid: 10, edgeSnap: true });

        expect(result.rect.width).toBe(120);
        expect(result.rect.depth).toBe(60);
        expect(input).toEqual(rect(7, 5, 120, 60));
    });
});
