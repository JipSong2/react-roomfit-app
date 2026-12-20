// src/util/budgetInput.test.ts
// 목표 예산 입력 문자열이 규칙대로(비움 = 예산 없음, 쉼표 허용, 범위) 해석되는지 검사
import { describe, it, expect } from 'vitest';
import { parseBudgetInput } from './budgetInput';
import { BUDGET_MAX } from '../domain/constants';

describe('parseBudgetInput', () => {
    it('정수는 그대로 읽고, 쉼표와 앞뒤 공백은 허용한다', () => {
        expect(parseBudgetInput('1000000')).toEqual({ ok: true, value: 1000000 });
        expect(parseBudgetInput(' 1,000,000 ')).toEqual({ ok: true, value: 1000000 });
    });

    it('비어 있거나 공백뿐이면 예산 없음(null)', () => {
        expect(parseBudgetInput('')).toEqual({ ok: true, value: null });
        expect(parseBudgetInput('   ')).toEqual({ ok: true, value: null });
    });

    it('0원과 상한(100억)은 통과한다', () => {
        expect(parseBudgetInput('0')).toEqual({ ok: true, value: 0 });
        expect(parseBudgetInput(String(BUDGET_MAX))).toEqual({ ok: true, value: BUDGET_MAX });
    });

    it('음수와 상한 초과는 범위 안내를 돌려준다', () => {
        for (const text of ['-1', String(BUDGET_MAX + 1)]) {
            const result = parseBudgetInput(text);
            expect(result.ok).toBe(false);
            if (!result.ok) expect(result.message).toContain('0~10,000,000,000원');
        }
    });

    it('소수, 문자 섞임은 숫자로 입력하라고 안내한다', () => {
        for (const text of ['1.5', '만원', '100원', '1e6']) {
            const result = parseBudgetInput(text);
            expect(result.ok).toBe(false);
            if (!result.ok) expect(result.message).toContain('숫자로');
        }
    });
});
