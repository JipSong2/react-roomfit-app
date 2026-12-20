// src/util/fileName.test.ts
// 파일 이름 만들기가 쓸 수 없는 문자를 바꾸고, 빈 이름·긴 이름도 안전하게 처리하는지 검사
import { describe, it, expect } from 'vitest';
import { formatDateStamp, makeFileName, makeRoomJsonFileName, sanitizeFileName } from './fileName';

describe('sanitizeFileName', () => {
    it('평범한 이름은 그대로 둔다 (한글, 공백 포함)', () => {
        expect(sanitizeFileName('내 원룸')).toBe('내 원룸');
    });

    it('파일명에 쓸 수 없는 문자 \\ / : * ? " < > | 는 _로 바꾼다', () => {
        expect(sanitizeFileName('a\\b/c:d*e?f"g<h>i|j')).toBe('a_b_c_d_e_f_g_h_i_j');
    });

    it('앞뒤 공백과 끝의 점을 정리한다', () => {
        expect(sanitizeFileName('  내 방  ')).toBe('내 방');
        expect(sanitizeFileName('내 방...')).toBe('내 방');
    });

    it('비었거나 정리 후 비면 기본 이름(방)을 쓴다', () => {
        expect(sanitizeFileName('')).toBe('방');
        expect(sanitizeFileName('   ')).toBe('방');
        expect(sanitizeFileName('...')).toBe('방');
    });

    it('너무 긴 이름은 50자로 자른다', () => {
        expect(sanitizeFileName('가'.repeat(80))).toHaveLength(50);
    });
});

describe('makeFileName', () => {
    it('<방이름>_<덧붙임>.<확장자> 형태로 만든다', () => {
        expect(makeFileName('내 원룸', '견적', 'csv')).toBe('내 원룸_견적.csv');
        expect(makeFileName('거실/2층', '20261214', 'png')).toBe('거실_2층_20261214.png');
    });
});

describe('makeRoomJsonFileName', () => {
    it('<방이름>.roomfit.json 형태이고, 쓸 수 없는 문자는 바꾼다', () => {
        expect(makeRoomJsonFileName('내 원룸')).toBe('내 원룸.roomfit.json');
        expect(makeRoomJsonFileName('a/b')).toBe('a_b.roomfit.json');
    });
});

describe('formatDateStamp', () => {
    it('YYYYMMDD 형태이고, 한 자리 월·일은 앞에 0을 붙인다', () => {
        expect(formatDateStamp(new Date(2026, 11, 14))).toBe('20261214');
        expect(formatDateStamp(new Date(2026, 0, 5))).toBe('20260105');
    });
});
