// src/components/editor/FurnitureCard.tsx
// 주요 기능: 카탈로그의 가구 카드 하나 - 색, 이름, 크기, 가격, 즐겨찾기(★), 사용자 지정 가구는 수정·삭제 버튼
// 적용 개념: Props로 이벤트 전달, 접근성(카드 본체 버튼과 보조 버튼을 따로 둠 - 버튼 안에 버튼을 넣지 않기), aria-pressed
// 상호작용 연계: CatalogPanel이 목록으로 그림. 카드 본체를 누르면 onAdd(방에 추가, FR-CAT-05), 끌면 onDragStart로 캔버스에 끌어다 놓기(FR-PLC-17), ★은 즐겨찾기 토글(FR-CAT-02),
//               수정·삭제는 사용자 지정 가구에만 보임(프리셋은 수정·삭제 불가, FR-CAT-04).

import type { PointerEvent } from 'react';
import type { FurnitureType } from '../../types/domain';
import { formatWon } from '../../util/format';

interface FurnitureCardProps {
    type: FurnitureType;
    isFavorite: boolean;
    onAdd: (type: FurnitureType) => void;
    onDragStart?: (event: PointerEvent<HTMLElement>, type: FurnitureType) => void; // 카드를 눌렀을 때 (끌면 캔버스에 끌어다 놓기가 됨)
    onToggleFavorite: (id: string) => void;
    onEdit?: (type: FurnitureType) => void;
    onDelete?: (type: FurnitureType) => void;
}

const smallButton =
    'rounded px-1.5 py-0.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900';

const FurnitureCard: React.FC<FurnitureCardProps> = ({ type, isFavorite, onAdd, onDragStart, onToggleFavorite, onEdit, onDelete }) => (
    <li className="flex items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white">
        <button
            type="button"
            onClick={() => onAdd(type)}
            onPointerDown={event => onDragStart?.(event, type)}
            aria-label={`${type.name} 방에 추가`}
            className="flex min-w-0 flex-1 cursor-grab touch-pan-y items-center gap-3 p-2 text-left transition-colors select-none hover:bg-slate-50"
        >
            <span
                aria-hidden="true"
                className="h-10 w-10 shrink-0 rounded-md border border-slate-300"
                style={{ backgroundColor: type.color }}
            />
            <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-900">{type.name}</span>
                <span className="block text-xs text-slate-500">
                    {type.width}×{type.depth}cm · {formatWon(type.price)}
                </span>
                {type.allowOverlap && <span className="block text-[11px] text-slate-400">깔개 (다른 가구 아래에 깔 수 있음)</span>}
            </span>
        </button>

        <div className="flex flex-col items-center justify-center gap-0.5 border-l border-slate-100 px-1">
            <button
                type="button"
                onClick={() => onToggleFavorite(type.id)}
                aria-pressed={isFavorite}
                aria-label={`${type.name} 즐겨찾기`}
                title={isFavorite ? '즐겨찾기 해제' : '즐겨찾기'}
                className={`rounded px-1.5 text-lg leading-none hover:bg-slate-100 ${isFavorite ? 'text-amber-500' : 'text-slate-400'}`}
            >
                {isFavorite ? '★' : '☆'}
            </button>
            {onEdit && (
                <button type="button" onClick={() => onEdit(type)} aria-label={`${type.name} 수정`} className={smallButton}>
                    수정
                </button>
            )}
            {onDelete && (
                <button
                    type="button"
                    onClick={() => onDelete(type)}
                    aria-label={`${type.name} 삭제`}
                    className={`${smallButton} text-red-600 hover:bg-red-50 hover:text-red-700`}
                >
                    삭제
                </button>
            )}
        </div>
    </li>
);

export default FurnitureCard;
