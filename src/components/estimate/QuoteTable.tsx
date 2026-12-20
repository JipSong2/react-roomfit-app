// src/components/estimate/QuoteTable.tsx
// 주요 기능: 품목별 소계 표 - 품목 / 단가 / 수량 / 소계와 마지막 합계 행 (FR-EST-03). 좁은 패널용 compact 모드는 단가를 품목 이름 아래에 작게 보여줌
// 적용 개념: 표 접근성(caption, scope), 빈 상태 처리, Props로 모양 바꾸기
// 상호작용 연계: 에디터 견적 패널(compact)과 결과 화면(전체)에서 사용. 줄 계산은 domain/pricing.buildQuoteLines(소계 내림차순).

import type { QuoteLine } from '../../domain/pricing';
import { formatWon } from '../../util/format';

interface QuoteTableProps {
    lines: QuoteLine[];
    total: number;
    compact?: boolean;
}

const QuoteTable: React.FC<QuoteTableProps> = ({ lines, total, compact = false }) => {
    if (lines.length === 0) {
        return <p className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-sm text-slate-500">배치된 가구가 없어요.</p>;
    }

    const cell = compact ? 'py-1.5 text-xs' : 'py-2 text-sm';
    const head = 'text-left font-medium text-slate-500';

    return (
        <table className="w-full border-collapse">
            <caption className="sr-only">품목별 소계</caption>
            <thead>
                <tr className="border-b border-slate-200">
                    <th scope="col" className={`${cell} ${head}`}>
                        품목
                    </th>
                    {!compact && (
                        <th scope="col" className={`${cell} ${head} text-right`}>
                            단가
                        </th>
                    )}
                    <th scope="col" className={`${cell} ${head} text-right`}>
                        수량
                    </th>
                    <th scope="col" className={`${cell} ${head} text-right`}>
                        소계
                    </th>
                </tr>
            </thead>
            <tbody>
                {lines.map(line => (
                    <tr key={line.key} className="border-b border-slate-100">
                        <th scope="row" className={`${cell} text-left font-normal text-slate-800`}>
                            {line.name}
                            {compact && <span className="block text-[11px] text-slate-400">{formatWon(line.unitPrice)}</span>}
                        </th>
                        {!compact && <td className={`${cell} text-right tabular-nums text-slate-700`}>{formatWon(line.unitPrice)}</td>}
                        <td className={`${cell} text-right tabular-nums text-slate-700`}>{line.quantity}</td>
                        <td className={`${cell} text-right tabular-nums text-slate-900`}>{formatWon(line.subtotal)}</td>
                    </tr>
                ))}
            </tbody>
            <tfoot>
                <tr>
                    <th scope="row" colSpan={compact ? 2 : 3} className={`${cell} text-left font-bold text-slate-900`}>
                        합계
                    </th>
                    <td className={`${cell} text-right font-bold tabular-nums text-slate-900`}>{formatWon(total)}</td>
                </tr>
            </tfoot>
        </table>
    );
};

export default QuoteTable;
