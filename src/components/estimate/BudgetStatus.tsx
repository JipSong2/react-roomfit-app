// src/components/estimate/BudgetStatus.tsx
// 주요 기능: 총 가격과 목표 예산을 비교한 결과 문구 - 초과(경고 색 + "초과" 글자), 남은 예산, 예산과 같음, 예산 없음 (FR-EST-04 AC1)
// 적용 개념: 판별 유니온 처리(switch), 색만으로 전달하지 않기(글자로도 구분), 접근성(role="status")
// 상호작용 연계: 에디터 견적 패널과 결과 화면에서 사용. 비교 계산은 domain/pricing.compareBudget. 초과해도 동작을 막지는 않고 알리기만 함.

import { compareBudget } from '../../domain/pricing';
import { formatWon } from '../../util/format';

interface BudgetStatusProps {
    total: number;
    budget: number | null;
}

const BudgetStatus: React.FC<BudgetStatusProps> = ({ total, budget }) => {
    const result = compareBudget(total, budget);

    switch (result.status) {
        case 'none':
            return <p className="text-sm text-slate-500">목표 예산이 없어요.</p>;
        case 'over':
            return (
                <p role="status" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                    ⚠ 예산을 {formatWon(result.diff)} 초과했어요
                </p>
            );
        case 'under':
            return (
                <p role="status" className="text-sm text-brand-800">
                    예산까지 {formatWon(result.diff)} 남았어요
                </p>
            );
        case 'equal':
            return (
                <p role="status" className="text-sm text-slate-700">
                    예산과 딱 같아요
                </p>
            );
    }
};

export default BudgetStatus;
