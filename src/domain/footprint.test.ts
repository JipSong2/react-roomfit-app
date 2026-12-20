// src/domain/footprint.test.ts
// 점유 영역 계산과 90도 회전(중심 유지)이 의도대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import { getFootprintSize, getFootprint, rotateItemClockwise } from './footprint';
import { makeItem } from './testFactories';

describe('getFootprintSize', () => {
    it('0도와 180도는 가로·세로 그대로', () => {
        expect(getFootprintSize({ width: 100, depth: 200, rotation: 0 })).toEqual({ width: 100, depth: 200 });
        expect(getFootprintSize({ width: 100, depth: 200, rotation: 180 })).toEqual({ width: 100, depth: 200 });
    });

    it('90도와 270도는 가로·세로가 서로 바뀐다', () => {
        expect(getFootprintSize({ width: 100, depth: 200, rotation: 90 })).toEqual({ width: 200, depth: 100 });
        expect(getFootprintSize({ width: 100, depth: 200, rotation: 270 })).toEqual({ width: 200, depth: 100 });
    });
});

describe('getFootprint', () => {
    it('위치(x, y)와 회전을 반영한 크기를 합쳐 돌려준다', () => {
        const item = makeItem({ x: 30, y: 40, width: 100, depth: 200, rotation: 90 });
        expect(getFootprint(item)).toEqual({ x: 30, y: 40, width: 200, depth: 100 });
    });
});

describe('rotateItemClockwise', () => {
    it('중심을 유지하며 회전한다: 100×200 가구가 (50,50)에 있으면 90도 후 (0,100), 점유 200×100', () => {
        const item = makeItem({ x: 50, y: 50, width: 100, depth: 200 });
        const rotated = rotateItemClockwise(item);

        expect(rotated.rotation).toBe(90);
        expect(rotated.x).toBe(0);
        expect(rotated.y).toBe(100);
        expect(getFootprint(rotated)).toEqual({ x: 0, y: 100, width: 200, depth: 100 });
    });

    it('회전해도 점유 영역의 중심점은 변하지 않는다', () => {
        const item = makeItem({ x: 50, y: 50, width: 100, depth: 200 });
        const before = getFootprint(item);
        const after = getFootprint(rotateItemClockwise(item));

        expect(after.x + after.width / 2).toBe(before.x + before.width / 2);
        expect(after.y + after.depth / 2).toBe(before.y + before.depth / 2);
    });

    it('네 번 돌리면 원래 위치와 각도로 돌아온다 (짝수 크기)', () => {
        const start = makeItem({ x: 50, y: 50, width: 100, depth: 200 });
        const angles: number[] = [];
        let current = start;

        for (let i = 0; i < 4; i++) {
            current = rotateItemClockwise(current);
            angles.push(current.rotation);
        }

        expect(angles).toEqual([90, 180, 270, 0]);
        expect(current).toEqual(start);
    });

    it('홀수 크기여도 결과 좌표는 항상 정수다', () => {
        const item = makeItem({ x: 0, y: 0, width: 101, depth: 51 });
        let current = item;

        for (let i = 0; i < 4; i++) {
            current = rotateItemClockwise(current);
            expect(Number.isInteger(current.x)).toBe(true);
            expect(Number.isInteger(current.y)).toBe(true);
        }
    });

    it('반올림 결과가 -0이 되지 않는다', () => {
        // 중심 (5.5, 5) -> 90도 후 y = round(5 - 5.5) = round(-0.5) = -0 이 될 수 있는 경우
        const rotated = rotateItemClockwise(makeItem({ x: 0, y: 0, width: 11, depth: 10 }));
        expect(Object.is(rotated.y, 0)).toBe(true);
    });

    it('원본을 수정하지 않고, 다른 속성은 그대로 유지한다', () => {
        const item = makeItem({ id: 'sofa', name: '소파', price: 400000, locked: true, x: 20, y: 30 });
        const snapshot = { ...item };
        const rotated = rotateItemClockwise(item);

        expect(item).toEqual(snapshot);
        expect(rotated.id).toBe('sofa');
        expect(rotated.name).toBe('소파');
        expect(rotated.price).toBe(400000);
        expect(rotated.locked).toBe(true);
        expect(rotated.width).toBe(item.width);
        expect(rotated.depth).toBe(item.depth);
    });

    it('방 안으로 가두지는 않는다 (벽 밖으로 나가는 보정은 commands가 담당)', () => {
        // 방 왼쪽 끝에 붙은 길쭉한 가구를 돌리면 x가 음수가 될 수 있음
        const rotated = rotateItemClockwise(makeItem({ x: 0, y: 0, width: 20, depth: 200 }));
        expect(rotated.x).toBeLessThan(0);
    });
});
