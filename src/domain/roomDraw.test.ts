// src/domain/roomDraw.test.ts
// 구역 그리기·이동의 위치 결정(정수화, 방 안 가두기, 스냅, 최소 크기, 가구와 겹침)이 맞는지 검사
import { describe, it, expect } from 'vitest';
import { buildDrawTargets, buildObstacleMoveTargets, computeDrawPreview, computeObstacleMovePreview } from './roomDraw';
import type { DragSettings } from './drag';
import { makeEditorDoc, makeItem, makeObstacle, makeRoom } from './testFactories';

const free: DragSettings = { scale: 1, grid: null, edgeSnap: false };

// 방 400×300, 가구 a(100×50)가 (200,100)에 있음
const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 200, y: 100 })] });
const draw = (sx: number, sy: number, cx: number, cy: number, settings = free, d = doc) =>
    computeDrawPreview({ x: sx, y: sy }, { x: cx, y: cy }, d, buildDrawTargets(d), settings);

describe('computeDrawPreview', () => {
    it('두 점으로 사각형을 만든다 (어느 방향으로 끌어도 같음)', () => {
        expect(draw(10, 10, 60, 40).rect).toEqual({ x: 10, y: 10, width: 50, depth: 30 });
        expect(draw(60, 40, 10, 10).rect).toEqual({ x: 10, y: 10, width: 50, depth: 30 });
        expect(draw(60, 10, 10, 40).rect).toEqual({ x: 10, y: 10, width: 50, depth: 30 });
        expect(draw(10, 10, 60, 40).valid).toBe(true);
    });

    it('소수 좌표는 정수로 반올림한다', () => {
        expect(draw(10.4, 10.4, 60.6, 40.6).rect).toEqual({ x: 10, y: 10, width: 51, depth: 31 });
    });

    it('방 밖으로 끌어도 방 안에서 멈춘다', () => {
        expect(draw(300, 200, 900, 900).rect).toEqual({ x: 300, y: 200, width: 100, depth: 100 });
        expect(draw(100, 100, -50, -50).rect).toEqual({ x: 0, y: 0, width: 100, depth: 100 });
    });

    it('가로·세로가 10cm 미만이면 tooSmall (10cm는 통과)', () => {
        expect(draw(10, 10, 19, 60).tooSmall).toBe(true);
        expect(draw(10, 10, 19, 60).valid).toBe(false);
        expect(draw(10, 10, 20, 20).valid).toBe(true);
    });

    it('이미 놓인 가구와 겹치면 무효 (item-conflict, 겹친 수)', () => {
        const result = draw(180, 90, 260, 130);
        expect(result.valid).toBe(false);
        expect(result.code).toBe('item-conflict');
        expect(result.count).toBe(1);
    });

    it('가구와 변만 맞닿으면 유효', () => {
        expect(draw(100, 100, 200, 150).valid).toBe(true);
    });

    it('다른 구역과 겹쳐도 유효하다', () => {
        const withObstacle = makeEditorDoc({ room: makeRoom({ obstacles: [makeObstacle({ x: 0, y: 0, width: 100, depth: 100 })] }) });
        expect(draw(50, 50, 150, 150, free, withObstacle).valid).toBe(true);
    });

    it('벽 근처에서는 벽에 붙고 가이드선 좌표를 알려 준다', () => {
        const result = draw(4, 100, 80, 150, { scale: 1, grid: null, edgeSnap: true });
        expect(result.rect.x).toBe(0);
        expect(result.guideXs).toContain(0);
    });

    it('격자 스냅이 켜져 있으면 두 점이 모두 격자에 맞춰진다', () => {
        const result = draw(13, 17, 58, 44, { scale: 1, grid: 10, edgeSnap: false });
        expect(result.rect).toEqual({ x: 10, y: 20, width: 50, depth: 20 });
    });
});

describe('computeObstacleMovePreview', () => {
    const obstacle = makeObstacle({ id: 'o', x: 0, y: 0, width: 50, depth: 50 });
    const withObstacle = makeEditorDoc({ room: makeRoom({ obstacles: [obstacle] }), items: doc.items });
    const move = (px: number, py: number, settings = free) =>
        computeObstacleMovePreview(obstacle, { x: px, y: py }, { x: 10, y: 10 }, withObstacle, buildObstacleMoveTargets(withObstacle, 'o'), settings);

    it('포인터를 따라가며 크기는 그대로다', () => {
        expect(move(110, 60).rect).toEqual({ x: 100, y: 50, width: 50, depth: 50 });
    });

    it('방 밖으로 끌면 방 안에 머문다', () => {
        expect(move(900, 900).rect).toEqual({ x: 350, y: 250, width: 50, depth: 50 });
    });

    it('가구 위로 옮기면 무효, 맞닿으면 유효', () => {
        expect(move(220, 120).valid).toBe(false); // rect (210,110)
        expect(move(160, 120).valid).toBe(true); // rect (150,110) -> 오른쪽 변 200이 가구 왼쪽 변에 맞닿음
    });

    it('자기 자신의 원래 자리에는 붙지 않는다 (대상에서 제외)', () => {
        expect(buildObstacleMoveTargets(withObstacle, 'o').xs).not.toContain(50);
    });
});
