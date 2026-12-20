// src/components/editor/BudgetPanel.tsx
// 주요 기능: 에디터 오른쪽 패널의 견적 요약 - 공간 점유율(숫자 + 막대), 목표 예산 입력과 초과 경고, 품목별 소계 표 (FR-EST-01~04)
// 적용 개념: Context(에디터 상태), useMemo(견적 계산 캐싱), 렌더 중 상태 동기화(되돌리기 등으로 예산이 바뀌면 입력칸도), 입력 검증 후 dispatch
// 상호작용 연계: 가구가 바뀌면 즉시 다시 계산됨(domain/pricing). 예산은 Enter·입력칸을 벗어날 때 SET_BUDGET으로 저장되고
//               (되돌리기 대상은 아니지만 자동 저장됨), 비우면 '예산 없음'. 입력 해석은 util/budgetInput.ts.

import { useMemo, useState } from 'react';
import { buildQuoteLines, calcOccupancyPercent, calcTotalPrice } from '../../domain/pricing';
import { useEditor } from '../../state/EditorContext';
import { useToast } from '../../context/ToastContext';
import { parseBudgetInput } from '../../util/budgetInput';
import BudgetStatus from '../estimate/BudgetStatus';
import OccupancyBar from '../estimate/OccupancyBar';
import QuoteTable from '../estimate/QuoteTable';
import NumberField from '../common/NumberField';

const budgetToText = (budget: number | null): string => (budget === null ? '' : String(budget));

const BudgetPanel: React.FC = () => {
    const { state, dispatch, doc } = useEditor();
    const { showToast } = useToast();

    const lines = useMemo(() => buildQuoteLines(doc.items), [doc.items]);
    const total = useMemo(() => calcTotalPrice(doc.items), [doc.items]);
    const occupancy = useMemo(() => calcOccupancyPercent(doc.room, doc.items), [doc.room, doc.items]);

    const [text, setText] = useState(budgetToText(state.budget));
    const [synced, setSynced] = useState(state.budget);
    if (synced !== state.budget) {
        setSynced(state.budget);
        setText(budgetToText(state.budget));
    }

    const commit = () => {
        const result = parseBudgetInput(text);
        if (!result.ok) {
            showToast(result.message, 'error');
            setText(budgetToText(state.budget)); // 올바르지 않으면 원래 값으로 되돌림
            return;
        }
        if (result.value === state.budget) {
            setText(budgetToText(state.budget)); // '1,000'처럼 쉼표·공백이 섞인 입력을 정리
            return;
        }
        dispatch({ type: 'SET_BUDGET', budget: result.value });
    };

    return (
        <section aria-labelledby="budget-title" className="space-y-4">
            <h2 id="budget-title" className="text-sm font-bold text-slate-900">
                견적
            </h2>

            <OccupancyBar percent={occupancy} />

            <div className="space-y-2">
                <NumberField
                    label="목표 예산"
                    unit="원"
                    value={text}
                    onChange={setText}
                    onBlur={commit}
                    onEnter={commit}
                    placeholder="비워 두면 예산 없음"
                />
                <BudgetStatus total={total} budget={state.budget} />
            </div>

            <QuoteTable lines={lines} total={total} compact />
        </section>
    );
};

export default BudgetPanel;
