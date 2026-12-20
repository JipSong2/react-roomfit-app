// src/components/estimate/OccupancyBar.tsx
// 주요 기능: 공간 점유율을 숫자(예: 23.4%)와 막대로 함께 보여줌 (FR-EST-02 AC3)
// 적용 개념: 접근성(role="progressbar", aria-valuenow), 색만으로 전달하지 않기(항상 숫자 병기), Tailwind
// 상호작용 연계: 에디터 견적 패널(BudgetPanel)과 결과 화면(ResultPage)이 같은 모양으로 사용. 점유율 계산은 domain/pricing.calcOccupancyPercent.
//               85% 이상이면 막대 색이 주황색으로 바뀌어 공간이 빡빡하다는 것을 알려 줌.

import { formatPercent } from '../../util/format';

interface OccupancyBarProps {
    percent: number; // 0~100 (소수 첫째 자리까지)
}

const OccupancyBar: React.FC<OccupancyBarProps> = ({ percent }) => (
    <div>
        <div className="flex items-baseline justify-between text-sm">
            <span className="text-slate-500">공간 점유율</span>
            <span className="font-medium text-slate-900">{formatPercent(percent)}</span>
        </div>
        <div
            role="progressbar"
            aria-label="공간 점유율"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-200"
        >
            <div
                className={`h-full rounded-full ${percent >= 85 ? 'bg-amber-500' : 'bg-brand-500'}`}
                style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
            />
        </div>
    </div>
);

export default OccupancyBar;
