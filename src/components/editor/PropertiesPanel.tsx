// src/components/editor/PropertiesPanel.tsx
// 주요 기능: 선택한 가구의 속성 패널 - 이름·크기·가격·회전 표시, x·y 숫자 입력, 회전·복제·잠금·삭제 버튼, 겹치는 순서 조정 (FR-PLC-08~12)
// 적용 개념: 제어 컴포넌트(입력 중에는 문자열로 보관), 렌더 중 상태 동기화(바깥에서 위치가 바뀌면 입력칸을 새 값으로), 접근성
// 상호작용 연계: EditorSidePanel 안에 들어가고, 모든 동작은 useItemActions(키보드 단축키와 같은 검사·안내)를 거침.
//               x·y는 Enter를 누르거나 입력칸을 벗어날 때 적용되고, 정수가 아니거나 규칙을 어기면 적용하지 않고 원래 값으로 되돌림.

import { useState } from 'react';
import type { PlacedItem } from '../../types/domain';
import { getFootprintSize } from '../../domain/footprint';
import { getFailureMessage } from '../../domain/messages';
import { useEditor } from '../../state/EditorContext';
import { getSelectedItem } from '../../state/selectors';
import { useToast } from '../../context/ToastContext';
import { useItemActions } from '../../hooks/useItemActions';
import type { ItemActions } from '../../hooks/useItemActions';
import { formatWon } from '../../util/format';
import { parseInteger } from '../../util/parse';
import Button from '../common/Button';
import NumberField from '../common/NumberField';

interface PositionFieldsProps {
    item: PlacedItem;
    onMove: ItemActions['move'];
}

// x, y 입력칸. 적용되지 않으면 입력칸을 현재 가구의 값으로 되돌림
const PositionFields: React.FC<PositionFieldsProps> = ({ item, onMove }) => {
    const { showToast } = useToast();
    const [xText, setXText] = useState(String(item.x));
    const [yText, setYText] = useState(String(item.y));

    // 드래그·방향키·되돌리기 등으로 위치가 바뀌면 입력칸도 새 값으로 (렌더 중 동기화)
    const [synced, setSynced] = useState({ x: item.x, y: item.y });
    if (synced.x !== item.x || synced.y !== item.y) {
        setSynced({ x: item.x, y: item.y });
        setXText(String(item.x));
        setYText(String(item.y));
    }

    const resetTexts = () => {
        setXText(String(item.x));
        setYText(String(item.y));
    };

    const commit = () => {
        const x = parseInteger(xText);
        const y = parseInteger(yText);

        if (x === null || y === null) {
            showToast(getFailureMessage('invalid-value'), 'error');
            resetTexts();
            return;
        }
        if (x === item.x && y === item.y) {
            resetTexts(); // ' 50'처럼 공백이 섞인 입력을 정리
            return;
        }
        if (!onMove(item.id, x, y)) resetTexts();
    };

    return (
        <div className="grid grid-cols-2 gap-3">
            <NumberField label="x (왼쪽)" unit="cm" value={xText} onChange={setXText} onBlur={commit} onEnter={commit} />
            <NumberField label="y (위쪽)" unit="cm" value={yText} onChange={setYText} onBlur={commit} onEnter={commit} />
        </div>
    );
};

const ORDER_BUTTONS = [
    { to: 'front', label: '맨 앞으로' },
    { to: 'forward', label: '한 칸 앞으로' },
    { to: 'backward', label: '한 칸 뒤로' },
    { to: 'back', label: '맨 뒤로' },
] as const;

const PropertiesPanel: React.FC = () => {
    const { state } = useEditor();
    const actions = useItemActions();
    const item = getSelectedItem(state);

    const title = (
        <h2 id="selected-title" className="text-sm font-bold text-slate-900">
            선택한 가구
        </h2>
    );

    if (!item) {
        return (
            <section aria-labelledby="selected-title">
                {title}
                <p className="mt-2 text-sm text-slate-500">방 안의 가구를 누르면 여기에 정보가 보여요.</p>
            </section>
        );
    }

    const size = getFootprintSize(item);
    const row = 'flex justify-between gap-2 text-sm';

    return (
        <section aria-labelledby="selected-title">
            {title}
            <p className="mt-2 text-base font-bold text-slate-900">
                {item.name}
                {item.locked && <span className="ml-2 text-xs font-medium text-slate-500">(잠김)</span>}
            </p>

            <dl className="mt-2 space-y-1">
                <div className={row}>
                    <dt className="text-slate-500">크기</dt>
                    <dd className="text-slate-800">
                        {size.width}×{size.depth} cm
                    </dd>
                </div>
                <div className={row}>
                    <dt className="text-slate-500">가격</dt>
                    <dd className="text-slate-800">{formatWon(item.price)}</dd>
                </div>
                <div className={row}>
                    <dt className="text-slate-500">회전</dt>
                    <dd className="text-slate-800">{item.rotation}°</dd>
                </div>
            </dl>

            <div className="mt-3">
                <PositionFields item={item} onMove={actions.move} />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
                <Button size="sm" onClick={() => actions.rotate(item.id)} aria-keyshortcuts="R">
                    회전 90°
                </Button>
                <Button size="sm" onClick={() => actions.duplicate(item.id)} aria-keyshortcuts="Control+D">
                    복제
                </Button>
                <Button size="sm" aria-pressed={item.locked} onClick={() => actions.toggleLock(item.id)}>
                    {item.locked ? '잠금 해제' : '잠금'}
                </Button>
                <Button size="sm" variant="danger" onClick={() => actions.remove(item.id)} aria-keyshortcuts="Delete">
                    삭제
                </Button>
            </div>

            <div role="group" aria-label="겹치는 순서" className="mt-3">
                <p className="mb-1 text-xs font-medium text-slate-500">겹치는 순서</p>
                <div className="grid grid-cols-2 gap-2">
                    {ORDER_BUTTONS.map(({ to, label }) => (
                        <Button key={to} size="sm" onClick={() => actions.reorder(item.id, to)}>
                            {label}
                        </Button>
                    ))}
                </div>
            </div>

            <p className="mt-3 text-xs text-slate-400">
                단축키: R 회전 · Ctrl+D 복제 · Delete 삭제 · 방향키 이동(Shift는 1cm) · Esc 선택 해제
            </p>
        </section>
    );
};

export default PropertiesPanel;
