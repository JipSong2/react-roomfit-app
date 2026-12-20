// src/util/budgetInput.ts
// 주요 기능: 목표 예산 입력칸의 문자열을 예산 값으로 바꾸기 (비워 두면 '예산 없음' = null, 쉼표 허용, 0~100억 원의 정수)
// 적용 개념: 입력 검증 함수 (판별 유니온: 성공이면 값, 실패면 안내 문구)
// 상호작용 연계: 에디터 견적 패널(BudgetPanel)이 Enter·포커스 해제 때 호출함. (FR-EST-04)
//               범위는 domain/constants.ts의 BUDGET_MAX이며 reducer의 SET_BUDGET·저장 데이터 검증과 같은 기준임.

import { BUDGET_MAX } from '../domain/constants';
import { parseInteger } from './parse';

export type BudgetInputResult = { ok: true; value: number | null } | { ok: false; message: string };

// 사용 예시: parseBudgetInput('1,000,000') -> { ok: true, value: 1000000 } / parseBudgetInput('  ') -> { ok: true, value: null }
export const parseBudgetInput = (text: string): BudgetInputResult => {
    const cleaned = text.replace(/,/g, '').trim();
    if (cleaned === '') return { ok: true, value: null };

    const value = parseInteger(cleaned);
    if (value === null) return { ok: false, message: '예산을 숫자로 입력해 주세요. (비워 두면 예산 없음)' };
    if (value < 0 || value > BUDGET_MAX) {
        return { ok: false, message: `예산은 0~${BUDGET_MAX.toLocaleString('ko-KR')}원 사이의 정수로 입력해 주세요.` };
    }
    return { ok: true, value };
};
