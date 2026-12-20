// src/util/parse.test.ts
// 입력 문자열을 정수로 바꾸는 함수가 올바른 값만 통과시키는지 검사
import { describe, it, expect } from 'vitest';
import { parseInteger } from './parse';

describe('parseInteger', () => {
    it('정수 문자열은 숫자로 바꾼다 (앞뒤 공백은 무시)', () => {
        expect(parseInteger('360')).toBe(360);
        expect(parseInteger('  360  ')).toBe(360);
        expect(parseInteger('0')).toBe(0);
        expect(parseInteger('007')).toBe(7);
    });

    it('부호가 있는 정수도 읽는다', () => {
        expect(parseInteger('-5')).toBe(-5);
        expect(parseInteger('+5')).toBe(5);
    });

    it('비어 있거나 공백뿐이면 null', () => {
        expect(parseInteger('')).toBeNull();
        expect(parseInteger('   ')).toBeNull();
    });

    it('소수, 문자 섞임, 지수 표기는 null', () => {
        expect(parseInteger('10.5')).toBeNull();
        expect(parseInteger('10cm')).toBeNull();
        expect(parseInteger('abc')).toBeNull();
        expect(parseInteger('1e3')).toBeNull();
        expect(parseInteger('1,000')).toBeNull();
        expect(parseInteger('- 5')).toBeNull();
    });

    it('너무 커서 정확히 표현할 수 없는 수는 null', () => {
        expect(parseInteger('99999999999999999999')).toBeNull();
    });
});
