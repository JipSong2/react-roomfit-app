// src/util/color.test.ts
// 색 밝기·대비 비율 계산이 알려진 값과 맞는지 검사
import { describe, it, expect } from 'vitest';
import { contrastRatio, mixColors, relativeLuminance } from './color';

describe('relativeLuminance', () => {
    it('검정은 0, 흰색은 1이다', () => {
        expect(relativeLuminance('#000000')).toBe(0);
        expect(relativeLuminance('#ffffff')).toBeCloseTo(1);
    });
});

describe('contrastRatio', () => {
    it('흰색과 검정은 21:1, 같은 색은 1:1이다', () => {
        expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21);
        expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1);
    });

    it('두 색의 순서를 바꿔도 같다', () => {
        expect(contrastRatio('#0d9488', '#ffffff')).toBeCloseTo(contrastRatio('#ffffff', '#0d9488'));
    });

    it('알려진 값: 흰 배경 위 #767676은 약 4.54:1 (WCAG 통과 경계의 회색)', () => {
        expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54);
    });
});

describe('mixColors', () => {
    it('비율 0이면 첫 색, 1이면 둘째 색, 0.5면 가운데 색이다', () => {
        expect(mixColors('#102030', '#ffffff', 0)).toBe('#102030');
        expect(mixColors('#102030', '#ffffff', 1)).toBe('#ffffff');
        expect(mixColors('#000000', '#ffffff', 0.5)).toBe('#808080');
    });

    it('올바르지 않은 색이면 오류를 던진다', () => {
        expect(() => mixColors('red', '#ffffff', 0.5)).toThrow();
    });
});
