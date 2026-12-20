// src/domain/drag.test.ts
// 드래그 중 위치 결정 파이프라인(정수화, 가두기, 스냅, 배치 판정)과 키보드 이동 간격이 맞는지 검사
import { describe, it, expect } from 'vitest';
import { computeCatalogDropPreview, computeDragPreview, getGrabOffset, getKeyboardStep } from './drag';
import type { DragSettings } from './drag';
import { buildSnapTargets } from './snap';
import { makeEditorDoc, makeItem, makeObstacle, makeRoom } from './testFactories';

// 방 400×300, 가구 a(100×50)를 (150,100)에서 끌고, 다른 가구 b(100×50)가 (250,200)에 있음
const doc = makeEditorDoc({
    items: [makeItem({ id: 'a', x: 150, y: 100 }), makeItem({ id: 'b', x: 250, y: 200 })],
});
const a = doc.items[0];
const targets = buildSnapTargets(doc.room, doc.items, 'a');
const free: DragSettings = { scale: 1, grid: null, edgeSnap: false };

// 가구의 왼쪽 위에서 (10,10) 떨어진 곳을 잡았다고 가정하고, 포인터가 (px,py)에 있을 때의 결과
const preview = (px: number, py: number, settings: DragSettings = free, items = doc) =>
    computeDragPreview(a, { x: px, y: py }, { x: 10, y: 10 }, items, targets, settings);

describe('getGrabOffset', () => {
    it('포인터와 가구 왼쪽 위의 차이', () => {
        expect(getGrabOffset({ x: 150, y: 100 }, { x: 160, y: 112 })).toEqual({ x: 10, y: 12 });
    });
});

describe('computeDragPreview - 위치 결정', () => {
    it('포인터를 따라가며 잡은 위치만큼 보정한다', () => {
        const result = preview(60, 70);
        expect(result.rect).toEqual({ x: 50, y: 60, width: 100, depth: 50 });
        expect(result.valid).toBe(true);
        expect(result.reason).toBeNull();
    });

    it('소수 좌표는 정수로 반올림한다 (-0도 만들지 않는다)', () => {
        const result = preview(60.6, 70.4);
        expect(result.rect.x).toBe(51);
        expect(result.rect.y).toBe(60);

        expect(Object.is(preview(10.2, 10.2).rect.x, 0)).toBe(true);
    });

    it('방 밖으로 끌어도 방 안에 머문다 (네 방향)', () => {
        expect(preview(-100, 100).rect.x).toBe(0);
        expect(preview(900, 100).rect.x).toBe(300);
        expect(preview(100, -100).rect.y).toBe(0);
        expect(preview(100, 900).rect.y).toBe(250);
    });

    it('회전한 가구는 점유 영역 크기로 계산한다', () => {
        const rotated = makeItem({ id: 'a', x: 150, y: 100, rotation: 90 }); // 점유 50×100
        const result = computeDragPreview(rotated, { x: 900, y: 900 }, { x: 0, y: 0 }, doc, targets, free);
        expect(result.rect).toEqual({ x: 350, y: 200, width: 50, depth: 100 });
    });
});

describe('computeDragPreview - 배치 판정', () => {
    it('다른 가구와 겹치면 무효이고 이유를 알려 준다', () => {
        const result = preview(270, 210); // rect (260,200) -> b(250,200)와 겹침
        expect(result.valid).toBe(false);
        expect(result.reason).toBe('overlaps-item');
    });

    it('변이 맞닿기만 하면 유효하다', () => {
        expect(preview(160, 210).valid).toBe(true); // rect (150,200) -> 오른쪽 변 250이 b의 왼쪽 변과 맞닿음 (겹침 아님)
    });

    it('자기 자신이 있던 자리와 겹치는 위치는 유효하다', () => {
        expect(preview(170, 120).valid).toBe(true);
    });

    it('배치 불가 구역 위는 무효 (hits-blocked)', () => {
        const withObstacle = makeEditorDoc({
            room: makeRoom({ obstacles: [makeObstacle({ x: 0, y: 0, width: 100, depth: 100 })] }),
            items: doc.items,
        });
        const result = preview(60, 60, free, withObstacle);
        expect(result.valid).toBe(false);
        expect(result.reason).toBe('hits-blocked');
    });

    it('겹침 허용 가구(러그)는 다른 가구 위에서도 유효하다', () => {
        const rug = makeItem({ id: 'a', x: 150, y: 100, allowOverlap: true });
        const result = computeDragPreview(rug, { x: 270, y: 210 }, { x: 10, y: 10 }, doc, targets, free);
        expect(result.valid).toBe(true);
    });
});

describe('computeDragPreview - 스냅', () => {
    it('벽 근처(5px)에서 벽에 붙고 가이드선 좌표를 알려 준다', () => {
        const result = preview(15, 100, { scale: 1, grid: null, edgeSnap: true }); // x=5 -> 0에 붙음
        expect(result.rect.x).toBe(0);
        expect(result.guideXs).toEqual([0]);
    });

    it('임계값은 화면 px 기준: 배율 2에서는 5cm(=10px)까지, 6cm는 붙지 않는다', () => {
        const options: DragSettings = { scale: 2, grid: null, edgeSnap: true };
        expect(preview(15, 100, options).rect.x).toBe(0); // x=5cm=10px
        expect(preview(16, 100, options).rect.x).toBe(6); // x=6cm=12px
    });

    it('다른 가구의 가장자리에도 붙는다', () => {
        // b의 왼쪽 변 250에 a의 오른쪽 변(x+100)이 붙으면 x=150
        const result = preview(165, 100, { scale: 1, grid: null, edgeSnap: true }); // x=155 -> 오른쪽 변 255 -> 250
        expect(result.rect.x).toBe(150);
        expect(result.guideXs).toEqual([250]);
    });

    it('가장자리 자석이 꺼져 있으면 격자에만 맞춘다', () => {
        const result = preview(37, 52, { scale: 1, grid: 10, edgeSnap: false }); // (27,42) -> (30,40)
        expect(result.rect).toMatchObject({ x: 30, y: 40 });
        expect(result.guideXs).toEqual([]);
    });

    it('격자 반올림으로 방 밖이 되면 다시 방 안으로 가둔다', () => {
        const odd = makeEditorDoc({ room: makeRoom({ width: 430, depth: 300 }), items: [a] });
        const oddTargets = buildSnapTargets(odd.room, odd.items, 'a');
        const result = computeDragPreview(a, { x: 900, y: 100 }, { x: 0, y: 0 }, odd, oddTargets, { scale: 1, grid: 50, edgeSnap: false });
        expect(result.rect.x).toBe(330); // 오른쪽 벽에 닿는 위치 (330 -> 격자 350은 방 밖이라 다시 가둠)
        expect(result.valid).toBe(true);
    });
});

describe('getKeyboardStep', () => {
    it('격자가 켜져 있으면 격자 간격, Shift면 1cm, 격자가 꺼져 있으면 1cm', () => {
        expect(getKeyboardStep(10, false)).toBe(10);
        expect(getKeyboardStep(50, false)).toBe(50);
        expect(getKeyboardStep(10, true)).toBe(1);
        expect(getKeyboardStep(null, false)).toBe(1);
    });
});

describe('computeCatalogDropPreview (카탈로그에서 끌어다 놓기)', () => {
    // 놓는 가구: 100×50 (아직 방에 없는 임시 가구)
    const incoming = makeItem({ id: '__new__' });
    const drop = (px: number, py: number, settings: DragSettings = free, d = doc) =>
        computeCatalogDropPreview(incoming, { x: px, y: py }, d, buildSnapTargets(d.room, d.items), settings);

    it('놓은 위치가 가구의 중심이 된다', () => {
        const result = drop(100, 60);
        expect(result.rect).toEqual({ x: 50, y: 35, width: 100, depth: 50 });
        expect(result.valid).toBe(true);
    });

    it('포인터가 방 밖이면 가까운 자리로 보내지 않고 방 밖 사유로 무효 처리한다', () => {
        const result = drop(450, 100);
        expect(result.valid).toBe(false);
        expect(result.reason).toBe('out-of-room');
    });

    it('가구가 방 경계에 걸쳐도 포인터가 방 안이면 방 안으로 가둔다', () => {
        const result = drop(10, 10);
        expect(result.rect.x).toBe(0);
        expect(result.rect.y).toBe(0);
        expect(result.valid).toBe(true);
    });

    it('다른 가구 위에 놓으면 무효이고 이유를 알려 준다', () => {
        const result = drop(300, 225); // 중심 (300,225) -> rect (250,200)이 b와 완전히 겹침
        expect(result.valid).toBe(false);
        expect(result.reason).toBe('overlaps-item');
    });
});
