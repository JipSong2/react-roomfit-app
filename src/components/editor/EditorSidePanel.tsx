// src/components/editor/EditorSidePanel.tsx
// 주요 기능: 에디터 오른쪽 패널 - 방 정보(크기, 가구 수, 총 가격)와, 배치 모드에서는 선택한 가구의 속성 패널 / 방 설정 모드에서는 방 설정 패널
// 적용 개념: Context(에디터 상태), useMemo(견적 계산 캐싱), 파생 값, 컴포넌트 분리
// 상호작용 연계: 총 가격·점유율은 domain/pricing.ts의 함수로 계산하고, 선택한 가구의 편집은 PropertiesPanel(5단계)이 담당함.
//               방 설정 모드(6단계)에서는 RoomSettingsPanel로 바뀜. 맨 아래에는 견적 요약(BudgetPanel: 점유율 막대, 예산, 소계 표)이 항상 보임(7단계).

import { useMemo } from 'react';
import { calcTotalPrice } from '../../domain/pricing';
import { useEditor } from '../../state/EditorContext';
import { formatWon } from '../../util/format';
import BudgetPanel from './BudgetPanel';
import PropertiesPanel from './PropertiesPanel';
import RoomSettingsPanel from './RoomSettingsPanel';
import type { RoomTool } from './RoomSettingsPanel';

interface EditorSidePanelProps {
    tool: RoomTool; // 방 설정 모드의 도구 (구역 그리기 켬/끔)
    onToolChange: (tool: RoomTool) => void;
}

const EditorSidePanel: React.FC<EditorSidePanelProps> = ({ tool, onToolChange }) => {
    const { state, doc } = useEditor();

    const totalPrice = useMemo(() => calcTotalPrice(doc.items), [doc.items]);

    const row = 'flex justify-between gap-2 text-sm';

    return (
        <div className="space-y-6 p-4">
            <section aria-labelledby="room-info-title">
                <h2 id="room-info-title" className="text-sm font-bold text-slate-900">
                    방 정보
                </h2>
                <dl className="mt-2 space-y-1">
                    <div className={row}>
                        <dt className="text-slate-500">크기</dt>
                        <dd className="text-slate-800">
                            {doc.room.width}×{doc.room.depth} cm
                        </dd>
                    </div>
                    <div className={row}>
                        <dt className="text-slate-500">가구</dt>
                        <dd className="text-slate-800">{doc.items.length}개</dd>
                    </div>
                    <div className={row}>
                        <dt className="text-slate-500">총 가격</dt>
                        <dd className="font-medium text-slate-900">{formatWon(totalPrice)}</dd>
                    </div>
                </dl>
            </section>

            {state.mode === 'room' ? <RoomSettingsPanel tool={tool} onToolChange={onToolChange} /> : <PropertiesPanel />}

            <BudgetPanel />
        </div>
    );
};

export default EditorSidePanel;
