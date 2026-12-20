// src/util/format.test.ts
// 화면 표시용 문자열 변환 함수가 의도대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import { formatWon, formatPercent, formatDateTime, formatTime } from './format';

describe('formatWon', () => {
    it('천 단위 쉼표를 넣고 "원"을 붙인다', () => {
        expect(formatWon(1234000)).toBe('1,234,000원');
        expect(formatWon(250000)).toBe('250,000원');
    });

    it('0과 세 자리 이하의 수도 올바르게 표시한다', () => {
        expect(formatWon(0)).toBe('0원');
        expect(formatWon(999)).toBe('999원');
    });
});

describe('formatPercent', () => {
    it('소수 첫째 자리까지 표시한다', () => {
        expect(formatPercent(23.4)).toBe('23.4%');
    });

    it('정수여도 소수 첫째 자리를 붙인다', () => {
        expect(formatPercent(24)).toBe('24.0%');
        expect(formatPercent(0)).toBe('0.0%');
        expect(formatPercent(100)).toBe('100.0%');
    });
});

describe('formatDateTime / formatTime', () => {
    // 시간대에 상관없이 같은 결과가 나오도록, 사용자 시간대 기준으로 만든 날짜를 ISO로 바꿔서 넘긴다
    const iso = new Date(2026, 11, 10, 14, 32).toISOString();

    it('월/일 시:분 형식으로 만든다', () => {
        expect(formatDateTime(iso)).toBe('12/10 14:32');
    });

    it('한 자리 월·일·시·분은 앞에 0을 붙인다', () => {
        const early = new Date(2026, 0, 5, 9, 5).toISOString();
        expect(formatDateTime(early)).toBe('01/05 09:05');
        expect(formatTime(early)).toBe('09:05');
    });

    it('시:분만 만든다', () => {
        expect(formatTime(iso)).toBe('14:32');
    });

    it('올바르지 않은 날짜 문자열은 빈 문자열을 돌려준다', () => {
        expect(formatDateTime('날짜아님')).toBe('');
        expect(formatTime('')).toBe('');
    });
});
