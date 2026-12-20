// src/domain/placement.test.ts
// 가구 배치 판정, 빈 자리 찾기, 전체 배치 검사, 방 크기 변경 검사가 의도대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import {
    checkPlacement,
    checkItemPlacement,
    findFreeSpot,
    findLayoutViolations,
    checkRoomResize,
} from './placement';
import { makeRoom, makeItem, makeObstacle, makeOpening, rect } from './testFactories';

describe('checkPlacement - 방 안 판정', () => {
    const ctx = { room: makeRoom(), items: [] };

    it('빈 방의 안쪽은 놓을 수 있다', () => {
        expect(checkPlacement(rect(50, 50, 100, 50), false, ctx)).toEqual({ ok: true });
    });

    it('벽에 닿는 것은 허용 (오른쪽·아래 끝까지)', () => {
        expect(checkPlacement(rect(0, 0, 100, 50), false, ctx).ok).toBe(true);
        expect(checkPlacement(rect(300, 250, 100, 50), false, ctx).ok).toBe(true);
    });

    it('방 밖으로 나가면 out-of-room', () => {
        expect(checkPlacement(rect(-1, 0, 100, 50), false, ctx)).toEqual({
            ok: false,
            reason: 'out-of-room',
            conflictIds: [],
        });
        expect(checkPlacement(rect(301, 0, 100, 50), false, ctx)).toMatchObject({ ok: false, reason: 'out-of-room' });
        expect(checkPlacement(rect(0, 251, 100, 50), false, ctx)).toMatchObject({ ok: false, reason: 'out-of-room' });
    });
});

describe('checkPlacement - 막힌 영역', () => {
    it('배치 불가 구역과 겹치면 hits-blocked, 변만 맞닿으면 허용', () => {
        const ctx = { room: makeRoom({ obstacles: [makeObstacle({ x: 0, y: 0, width: 100, depth: 100 })] }), items: [] };

        expect(checkPlacement(rect(50, 50, 100, 50), false, ctx)).toMatchObject({ ok: false, reason: 'hits-blocked' });
        expect(checkPlacement(rect(100, 0, 100, 50), false, ctx).ok).toBe(true);
    });

    it('문이 열리는 자리에 놓을 수 없다', () => {
        // 아래 벽 문: 열림 영역 (50,210,90,90)
        const ctx = { room: makeRoom({ openings: [makeOpening({ wall: 'bottom', offset: 50, width: 90 })] }), items: [] };

        expect(checkPlacement(rect(60, 230, 50, 50), false, ctx)).toMatchObject({ ok: false, reason: 'hits-blocked' });
        expect(checkPlacement(rect(60, 150, 50, 50), false, ctx).ok).toBe(true); // 열림 영역 바로 위
    });

    it('창문 앞에는 놓을 수 있다', () => {
        const ctx = {
            room: makeRoom({ openings: [makeOpening({ kind: 'window', wall: 'bottom', offset: 50, width: 90 })] }),
            items: [],
        };
        expect(checkPlacement(rect(60, 250, 50, 50), false, ctx).ok).toBe(true);
    });

    it('겹침 허용 가구(러그)도 막힌 영역에는 놓을 수 없다', () => {
        const ctx = { room: makeRoom({ obstacles: [makeObstacle({ x: 0, y: 0, width: 100, depth: 100 })] }), items: [] };
        expect(checkPlacement(rect(50, 50, 100, 50), true, ctx)).toMatchObject({ ok: false, reason: 'hits-blocked' });
    });
});

describe('checkPlacement - 가구끼리', () => {
    const room = makeRoom();

    it('다른 가구와 겹치면 overlaps-item이고 충돌한 가구 id를 알려준다', () => {
        const items = [makeItem({ id: 'a', x: 0, y: 0, width: 100, depth: 100 })];
        expect(checkPlacement(rect(50, 50, 100, 100), false, { room, items })).toEqual({
            ok: false,
            reason: 'overlaps-item',
            conflictIds: ['a'],
        });
    });

    it('여러 가구와 겹치면 모두 알려준다', () => {
        const items = [
            makeItem({ id: 'a', x: 0, y: 0, width: 100, depth: 100 }),
            makeItem({ id: 'b', x: 100, y: 0, width: 100, depth: 100 }),
        ];
        const result = checkPlacement(rect(50, 0, 100, 100), false, { room, items });

        expect(result).toMatchObject({ ok: false, reason: 'overlaps-item' });
        if (!result.ok) expect(result.conflictIds).toEqual(['a', 'b']);
    });

    it('변이 맞닿기만 하면 허용', () => {
        const items = [makeItem({ id: 'a', x: 0, y: 0, width: 100, depth: 100 })];
        expect(checkPlacement(rect(100, 0, 100, 100), false, { room, items }).ok).toBe(true);
        expect(checkPlacement(rect(0, 100, 100, 100), false, { room, items }).ok).toBe(true);
    });

    it('러그를 소파 위에 놓을 수 있다 (겹침 허용 가구를 놓는 경우)', () => {
        const items = [makeItem({ id: 'sofa', x: 100, y: 100, width: 200, depth: 90 })];
        expect(checkPlacement(rect(100, 100, 200, 140), true, { room, items }).ok).toBe(true);
    });

    it('소파를 러그 위에 놓을 수 있다 (이미 있는 가구가 겹침 허용인 경우)', () => {
        const items = [makeItem({ id: 'rug', allowOverlap: true, x: 100, y: 100, width: 200, depth: 140 })];
        expect(checkPlacement(rect(100, 100, 200, 90), false, { room, items }).ok).toBe(true);
    });

    it('ignoreId로 지정한 가구(자기 자신)는 검사에서 제외한다', () => {
        const items = [makeItem({ id: 'a', x: 0, y: 0, width: 100, depth: 100 })];
        expect(checkPlacement(rect(0, 0, 100, 100), false, { room, items })).toMatchObject({ ok: false });
        expect(checkPlacement(rect(0, 0, 100, 100), false, { room, items, ignoreId: 'a' })).toEqual({ ok: true });
    });
});

describe('checkPlacement - 이유의 우선순위', () => {
    it('방 밖이면 다른 위반이 있어도 out-of-room이 먼저다', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ x: 350, y: 250, width: 50, depth: 50 })] });
        const items = [makeItem({ id: 'a', x: 350, y: 250, width: 50, depth: 50 })];
        expect(checkPlacement(rect(350, 250, 100, 100), false, { room, items })).toMatchObject({
            reason: 'out-of-room',
        });
    });

    it('막힌 영역과 가구 겹침이 함께 있으면 hits-blocked가 먼저다', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ x: 0, y: 0, width: 100, depth: 100 })] });
        const items = [makeItem({ id: 'a', x: 50, y: 50, width: 100, depth: 100 })];
        expect(checkPlacement(rect(60, 60, 50, 50), false, { room, items })).toMatchObject({ reason: 'hits-blocked' });
    });
});

describe('checkItemPlacement', () => {
    const room = makeRoom();

    it('자기 자신과는 겹침으로 보지 않는다', () => {
        const item = makeItem({ id: 'a', x: 10, y: 10 });
        expect(checkItemPlacement(item, { room, items: [item] })).toEqual({ ok: true });
    });

    it('다른 가구와 겹치면 위반이다', () => {
        const a = makeItem({ id: 'a', x: 0, y: 0 });
        const b = makeItem({ id: 'b', x: 50, y: 20 });
        expect(checkItemPlacement(b, { room, items: [a, b] })).toMatchObject({ ok: false, reason: 'overlaps-item' });
    });

    it('회전을 반영한 점유 영역으로 판정한다', () => {
        // 100×50 가구를 90도로 돌리면 점유 50×100
        const fits = makeItem({ x: 350, y: 0, rotation: 90 }); // 오른쪽 끝 400
        const out = makeItem({ x: 351, y: 0, rotation: 90 }); // 401
        expect(checkItemPlacement(fits, { room, items: [fits] }).ok).toBe(true);
        expect(checkItemPlacement(out, { room, items: [out] })).toMatchObject({ reason: 'out-of-room' });
    });
});

describe('findFreeSpot', () => {
    const size = { width: 100, depth: 60 };

    it('빈 방에서는 방 중앙에 맞춰 놓는다', () => {
        expect(findFreeSpot(size, false, { room: makeRoom(), items: [] })).toEqual({ x: 150, y: 120 });
    });

    it('중앙이 차 있으면 가장 가까운 빈자리를 고른다 (거리가 같으면 위쪽 우선)', () => {
        const items = [makeItem({ id: 'a', x: 150, y: 120, width: 100, depth: 60 })];
        expect(findFreeSpot(size, false, { room: makeRoom(), items })).toEqual({ x: 150, y: 60 });
    });

    it('배치 불가 구역을 피해서 찾는다', () => {
        const room = makeRoom({ width: 200, depth: 100, obstacles: [makeObstacle({ x: 0, y: 0, width: 100, depth: 100 })] });
        expect(findFreeSpot({ width: 50, depth: 50 }, false, { room, items: [] })).toEqual({ x: 100, y: 20 });
    });

    it('빈 자리가 없으면 null', () => {
        const room = makeRoom({ width: 100, depth: 100 });
        const items = [makeItem({ id: 'a', x: 0, y: 0, width: 100, depth: 100 })];
        expect(findFreeSpot({ width: 10, depth: 10 }, false, { room, items })).toBeNull();
    });

    it('가구가 방보다 크면 null, 방과 같은 크기면 (0,0)', () => {
        expect(findFreeSpot({ width: 500, depth: 50 }, false, { room: makeRoom(), items: [] })).toBeNull();
        expect(findFreeSpot({ width: 400, depth: 300 }, false, { room: makeRoom(), items: [] })).toEqual({ x: 0, y: 0 });
    });

    it('겹침 허용 가구는 다른 가구 위에도 놓을 수 있다', () => {
        const items = [makeItem({ id: 'a', x: 150, y: 120, width: 100, depth: 60 })];
        expect(findFreeSpot(size, true, { room: makeRoom(), items })).toEqual({ x: 150, y: 120 });
    });

    it('선호 위치를 주면 그 근처를 찾고, 방 밖이면 안쪽으로 보정한다', () => {
        const ctx = { room: makeRoom(), items: [] };
        expect(findFreeSpot(size, false, ctx, { x: 50, y: 50 })).toEqual({ x: 0, y: 20 });
        expect(findFreeSpot(size, false, ctx, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    });

    it('탐색 간격(step)을 바꾸면 그 간격의 위치에서 찾는다', () => {
        const items = [makeItem({ id: 'a', x: 150, y: 120, width: 100, depth: 60 })];
        expect(findFreeSpot(size, false, { room: makeRoom(), items }, undefined, 50)).toEqual({ x: 150, y: 50 });
    });

    it('같은 입력이면 항상 같은 결과다', () => {
        const items = [makeItem({ id: 'a', x: 150, y: 120, width: 100, depth: 60 })];
        const ctx = { room: makeRoom(), items };
        expect(findFreeSpot(size, false, ctx)).toEqual(findFreeSpot(size, false, ctx));
    });
});

describe('findLayoutViolations', () => {
    const room = makeRoom({ obstacles: [makeObstacle({ x: 300, y: 200, width: 100, depth: 100 })] });

    it('규칙을 모두 지키는 배치는 빈 배열', () => {
        const items = [
            makeItem({ id: 'a', x: 0, y: 0 }),
            makeItem({ id: 'b', x: 100, y: 0 }), // a와 변만 맞닿음
        ];
        expect(findLayoutViolations(room, items)).toEqual([]);
    });

    it('방 밖으로 나간 가구를 찾아낸다', () => {
        const items = [makeItem({ id: 'a', x: 350, y: 0 })]; // 오른쪽 끝 450
        expect(findLayoutViolations(room, items)).toEqual([{ itemId: 'a', reason: 'out-of-room' }]);
    });

    it('막힌 영역과 겹친 가구를 찾아낸다', () => {
        // 방 안(x 310~390, y 220~270)에 있지만 구역(300,200,100,100)과 겹침
        const items = [makeItem({ id: 'a', x: 310, y: 220, width: 80 })];
        expect(findLayoutViolations(room, items)).toEqual([{ itemId: 'a', reason: 'hits-blocked' }]);
    });

    it('서로 겹친 가구는 둘 다 위반으로 나온다', () => {
        const items = [makeItem({ id: 'a', x: 0, y: 0 }), makeItem({ id: 'b', x: 50, y: 20 })];
        expect(findLayoutViolations(room, items)).toEqual([
            { itemId: 'a', reason: 'overlaps-item' },
            { itemId: 'b', reason: 'overlaps-item' },
        ]);
    });

    it('러그가 가구 위에 놓인 것은 위반이 아니다', () => {
        const items = [
            makeItem({ id: 'sofa', x: 0, y: 0, width: 200, depth: 90 }),
            makeItem({ id: 'rug', allowOverlap: true, x: 0, y: 0, width: 200, depth: 140 }),
        ];
        expect(findLayoutViolations(room, items)).toEqual([]);
    });
});

describe('checkRoomResize', () => {
    const itemA = makeItem({ id: 'a', x: 100, y: 100, width: 100, depth: 50 }); // 오른쪽 끝 200

    it('같은 크기, 키우는 변경은 항상 허용', () => {
        const room = makeRoom();
        expect(checkRoomResize(room, [itemA], 400, 300)).toEqual({ ok: true });
        expect(checkRoomResize(room, [itemA], 500, 400)).toEqual({ ok: true });
    });

    it('줄였을 때 가구가 방 밖으로 나가면 거부하고, 문제가 된 개수를 알려준다', () => {
        expect(checkRoomResize(makeRoom(), [itemA], 150, 300)).toEqual({
            ok: false,
            reason: 'conflict',
            violationCount: 1,
        });
    });

    it('가구가 딱 맞게 남는 크기(경계)까지는 허용', () => {
        expect(checkRoomResize(makeRoom(), [itemA], 200, 300)).toEqual({ ok: true });
    });

    it('허용 범위를 벗어난 크기는 invalid-size', () => {
        const room = makeRoom();
        expect(checkRoomResize(room, [], 99, 300)).toMatchObject({ ok: false, reason: 'invalid-size' });
        expect(checkRoomResize(room, [], 400, 2001)).toMatchObject({ ok: false, reason: 'invalid-size' });
        expect(checkRoomResize(room, [], 400.5, 300)).toMatchObject({ ok: false, reason: 'invalid-size' });
    });

    it('아래 벽 문의 열림 영역이 위로 올라와 가구와 부딪히면 거부한다', () => {
        const room = makeRoom({ openings: [makeOpening({ wall: 'bottom', offset: 50, width: 90 })] });
        const itemB = makeItem({ id: 'b', x: 50, y: 150, width: 90, depth: 50 }); // y 150~200
        expect(findLayoutViolations(room, [itemB])).toEqual([]); // 줄이기 전에는 문제없음

        // 깊이 250으로 줄이면 열림 영역이 y 160~250 -> 가구(150~200)와 겹침
        expect(checkRoomResize(room, [itemB], 400, 250)).toEqual({ ok: false, reason: 'conflict', violationCount: 1 });
    });

    it('오른쪽 벽 문의 열림 영역이 왼쪽으로 옮겨져 가구와 부딪히면 거부한다', () => {
        const room = makeRoom({ openings: [makeOpening({ wall: 'right', offset: 50, width: 90 })] });
        const itemC = makeItem({ id: 'c', x: 200, y: 50, width: 100, depth: 90 }); // x 200~300
        expect(findLayoutViolations(room, [itemC])).toEqual([]);

        // 가로 350으로 줄이면 열림 영역이 x 260~350 -> 가구(200~300)와 겹침
        expect(checkRoomResize(room, [itemC], 350, 300)).toEqual({ ok: false, reason: 'conflict', violationCount: 1 });
    });

    it('줄인 벽보다 길어진 개구부, 방 밖으로 나간 구역도 문제로 센다', () => {
        const withWindow = makeRoom({
            openings: [makeOpening({ id: 'w', kind: 'window', wall: 'top', offset: 300, width: 80 })],
        });
        const withObstacle = makeRoom({ obstacles: [makeObstacle({ id: 'o', x: 300, y: 200, width: 100, depth: 100 })] });

        expect(checkRoomResize(withWindow, [], 350, 300)).toEqual({ ok: false, reason: 'conflict', violationCount: 1 });
        expect(checkRoomResize(withObstacle, [], 350, 300)).toEqual({ ok: false, reason: 'conflict', violationCount: 1 });
    });

    it('구역과 가구가 함께 문제가 되면 각각 한 개씩 센다', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ id: 'o', x: 300, y: 200, width: 100, depth: 100 })] });
        expect(checkRoomResize(room, [itemA], 150, 300)).toEqual({ ok: false, reason: 'conflict', violationCount: 2 });
    });
});
