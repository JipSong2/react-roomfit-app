// src/components/editor/CatalogDragChip.tsx
// 주요 기능: 카탈로그 카드를 끄는 동안 마우스를 따라다니는 이름표 (가구 이름·크기, 캔버스 위에서 놓을 수 없는 자리면 빨간 안내)
// 적용 개념: createPortal(body에 직접 그리기), position: fixed, 색만으로 전달하지 않기(무효는 글자로도 안내)
// 상호작용 연계: RoomCanvas가 useCatalogDrag의 drag 상태로 그림. 클릭을 가로채지 않도록 pointer-events를 끔. (FR-PLC-17)

import { createPortal } from 'react-dom';
import type { FurnitureType, Point } from '../../types/domain';

interface CatalogDragChipProps {
    type: FurnitureType;
    client: Point; // 포인터의 브라우저 화면 좌표
    status: 'outside' | 'valid' | 'invalid'; // 캔버스 밖 / 놓을 수 있음 / 놓을 수 없음
}

const STATUS_STYLES: Record<CatalogDragChipProps['status'], string> = {
    outside: 'border-slate-300 bg-white text-slate-700',
    valid: 'border-brand-500 bg-brand-50 text-brand-900',
    invalid: 'border-red-400 bg-red-50 text-red-800',
};

const CatalogDragChip: React.FC<CatalogDragChipProps> = ({ type, client, status }) =>
    createPortal(
        <div
            aria-hidden="true"
            className={`pointer-events-none fixed z-[70] rounded-lg border px-2.5 py-1.5 text-xs shadow-lg ${STATUS_STYLES[status]}`}
            style={{ left: client.x + 14, top: client.y + 14 }}
        >
            <span className="font-bold">{type.name}</span>
            <span className="ml-1.5 text-slate-500">
                {type.width}×{type.depth}cm
            </span>
            {status === 'invalid' && <span className="mt-0.5 block font-medium">여기에는 놓을 수 없어요</span>}
            {status === 'outside' && <span className="mt-0.5 block text-slate-500">방 위로 끌어다 놓으세요</span>}
        </div>,
        document.body
    );

export default CatalogDragChip;
