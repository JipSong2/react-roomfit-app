// src/domain/geometry.test.ts
// 직사각형 계산(겹침, 포함, 교집합, 합집합 면적, 가두기)이 의도대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import {
    rectsOverlap,
    rectContains,
    rectArea,
    intersectRect,
    unionArea,
    clampRectIntoRect,
} from './geometry';
import { rect } from './testFactories';

describe('rectsOverlap', () => {
    it('일부가 겹치면 true', () => {
        expect(rectsOverlap(rect(0, 0, 10, 10), rect(5, 5, 10, 10))).toBe(true);
    });

    it('변이 맞닿기만 하면 겹침이 아니다 (오른쪽·아래쪽 모두)', () => {
        expect(rectsOverlap(rect(0, 0, 10, 10), rect(10, 0, 10, 10))).toBe(false);
        expect(rectsOverlap(rect(0, 0, 10, 10), rect(0, 10, 10, 10))).toBe(false);
    });

    it('꼭짓점만 맞닿아도 겹침이 아니다', () => {
        expect(rectsOverlap(rect(0, 0, 10, 10), rect(10, 10, 10, 10))).toBe(false);
    });

    it('한쪽이 다른 쪽 안에 완전히 들어 있으면 true', () => {
        expect(rectsOverlap(rect(0, 0, 100, 100), rect(10, 10, 5, 5))).toBe(true);
    });

    it('떨어져 있으면 false', () => {
        expect(rectsOverlap(rect(0, 0, 10, 10), rect(50, 50, 10, 10))).toBe(false);
    });

    it('순서를 바꿔도 결과가 같다 (대칭)', () => {
        const a = rect(0, 0, 10, 10);
        const b = rect(5, 5, 10, 10);
        const c = rect(10, 0, 10, 10);
        expect(rectsOverlap(a, b)).toBe(rectsOverlap(b, a));
        expect(rectsOverlap(a, c)).toBe(rectsOverlap(c, a));
    });

    it('면적이 0인 사각형은 어떤 것과도 겹치지 않는다', () => {
        expect(rectsOverlap(rect(5, 5, 0, 10), rect(0, 0, 100, 100))).toBe(false);
        expect(rectsOverlap(rect(0, 0, 100, 100), rect(5, 5, 10, 0))).toBe(false);
    });
});

describe('rectContains', () => {
    const outer = rect(0, 0, 100, 100);

    it('안쪽에 있으면 true', () => {
        expect(rectContains(outer, rect(10, 10, 20, 20))).toBe(true);
    });

    it('경계에 닿아도 true (네 변 모두)', () => {
        expect(rectContains(outer, rect(0, 0, 20, 20))).toBe(true);
        expect(rectContains(outer, rect(80, 80, 20, 20))).toBe(true);
    });

    it('같은 사각형이면 true', () => {
        expect(rectContains(outer, rect(0, 0, 100, 100))).toBe(true);
    });

    it('1cm라도 삐져나오면 false (네 방향)', () => {
        expect(rectContains(outer, rect(-1, 10, 20, 20))).toBe(false);
        expect(rectContains(outer, rect(10, -1, 20, 20))).toBe(false);
        expect(rectContains(outer, rect(81, 10, 20, 20))).toBe(false);
        expect(rectContains(outer, rect(10, 81, 20, 20))).toBe(false);
    });

    it('바깥 사각형이 더 작으면 false', () => {
        expect(rectContains(rect(0, 0, 10, 10), outer)).toBe(false);
    });
});

describe('rectArea', () => {
    it('가로 × 세로', () => {
        expect(rectArea(rect(3, 4, 10, 20))).toBe(200);
    });
});

describe('intersectRect', () => {
    it('겹치는 부분을 돌려준다', () => {
        expect(intersectRect(rect(0, 0, 10, 10), rect(5, 5, 10, 10))).toEqual(rect(5, 5, 5, 5));
    });

    it('한쪽이 안에 들어 있으면 안쪽 사각형이 결과다', () => {
        expect(intersectRect(rect(0, 0, 100, 100), rect(10, 20, 30, 40))).toEqual(rect(10, 20, 30, 40));
    });

    it('변만 맞닿거나 떨어져 있으면 null', () => {
        expect(intersectRect(rect(0, 0, 10, 10), rect(10, 0, 10, 10))).toBeNull();
        expect(intersectRect(rect(0, 0, 10, 10), rect(50, 50, 10, 10))).toBeNull();
    });
});

describe('unionArea', () => {
    it('사각형이 없으면 0', () => {
        expect(unionArea([])).toBe(0);
    });

    it('하나면 그 사각형의 면적', () => {
        expect(unionArea([rect(0, 0, 10, 20)])).toBe(200);
    });

    it('떨어져 있으면 면적의 합', () => {
        expect(unionArea([rect(0, 0, 10, 10), rect(50, 50, 10, 10)])).toBe(200);
    });

    it('일부가 겹치면 겹친 부분을 한 번만 센다: 100 + 100 - 25 = 175', () => {
        expect(unionArea([rect(0, 0, 10, 10), rect(5, 5, 10, 10)])).toBe(175);
    });

    it('같은 사각형이 두 번 들어 있어도 한 번만 센다', () => {
        expect(unionArea([rect(0, 0, 10, 10), rect(0, 0, 10, 10)])).toBe(100);
    });

    it('변만 맞닿은 사각형은 면적의 합', () => {
        expect(unionArea([rect(0, 0, 10, 10), rect(10, 0, 10, 10)])).toBe(200);
    });

    it('큰 사각형 안에 작은 사각형이 있으면 큰 사각형의 면적', () => {
        expect(unionArea([rect(0, 0, 100, 100), rect(10, 10, 20, 20)])).toBe(10000);
    });

    it('옆으로 이어서 겹친 세 사각형도 맞게 계산한다', () => {
        // x 0~20, y 0~10 이 모두 덮임 -> 200
        expect(unionArea([rect(0, 0, 10, 10), rect(5, 0, 10, 10), rect(10, 0, 10, 10)])).toBe(200);
    });

    it('L자 모양(겹침 없이 이어 붙임)의 면적', () => {
        // 세로 막대 10×30 + 가로 막대 20×10 (겹침 100) -> 300 + 200 - 100 = 400
        expect(unionArea([rect(0, 0, 10, 30), rect(0, 20, 20, 10)])).toBe(400);
    });

    it('입력 순서가 달라도 결과가 같다', () => {
        const a = rect(0, 0, 100, 100);
        const b = rect(50, 50, 100, 100);
        const c = rect(120, 0, 30, 60);
        expect(unionArea([a, b, c])).toBe(unionArea([c, b, a]));
    });

    it('면적이 0인 사각형은 무시한다', () => {
        expect(unionArea([rect(0, 0, 10, 10), rect(5, 5, 0, 10)])).toBe(100);
    });
});

describe('clampRectIntoRect', () => {
    const bounds = rect(0, 0, 100, 100);

    it('이미 안에 있으면 그대로', () => {
        expect(clampRectIntoRect(rect(10, 10, 20, 20), bounds)).toEqual(rect(10, 10, 20, 20));
    });

    it('오른쪽·아래로 넘치면 안쪽으로 당긴다', () => {
        expect(clampRectIntoRect(rect(95, 10, 20, 20), bounds)).toEqual(rect(80, 10, 20, 20));
        expect(clampRectIntoRect(rect(10, 95, 20, 20), bounds)).toEqual(rect(10, 80, 20, 20));
    });

    it('왼쪽·위로 넘치면 안쪽으로 민다', () => {
        expect(clampRectIntoRect(rect(-30, 10, 20, 20), bounds)).toEqual(rect(0, 10, 20, 20));
        expect(clampRectIntoRect(rect(10, -30, 20, 20), bounds)).toEqual(rect(10, 0, 20, 20));
    });

    it('범위가 원점에서 떨어져 있어도 맞게 가둔다', () => {
        expect(clampRectIntoRect(rect(0, 0, 20, 20), rect(10, 10, 100, 100))).toEqual(rect(10, 10, 20, 20));
    });

    it('범위보다 큰 사각형은 범위의 왼쪽 위에 맞춘다', () => {
        expect(clampRectIntoRect(rect(5, 5, 200, 50), bounds)).toEqual(rect(0, 5, 200, 50));
    });

    it('크기는 바꾸지 않고, 원본을 수정하지 않는다', () => {
        const original = rect(95, 95, 20, 30);
        const result = clampRectIntoRect(original, bounds);
        expect(result.width).toBe(20);
        expect(result.depth).toBe(30);
        expect(original).toEqual(rect(95, 95, 20, 30));
    });
});
