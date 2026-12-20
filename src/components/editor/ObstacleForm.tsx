// src/components/editor/ObstacleForm.tsx
// 주요 기능: 선택한 배치 불가 구역의 편집 폼 - 위치(x, y), 크기(가로·세로), 종류(기둥/붙박이/기타), 이름 입력과 적용·삭제 버튼 (FR-ROOM-03)
// 적용 개념: 제어 컴포넌트 폼(입력 중에는 문자열), form 제출(Enter로도 적용), 입력 검증은 숫자 변환까지만 하고 규칙 판정은 commands가 함
// 상호작용 연계: RoomSettingsPanel이 구역을 선택했을 때 보여줌. 부모가 key에 현재 값들을 넣어, 드래그·되돌리기 등으로 값이 바뀌면 폼이 새 값으로 다시 시작함.
//               적용은 useRoomActions.updateObstacle이 검사(방 안, 최소 10cm, 이미 놓인 가구와 겹침)하고 이유를 안내함.

import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Obstacle, ObstacleKind } from '../../types/domain';
import { OBSTACLE_LABEL_MAX } from '../../domain/constants';
import { getFailureMessage } from '../../domain/messages';
import type { RoomActions } from '../../hooks/useRoomActions';
import { useToast } from '../../context/ToastContext';
import { parseInteger } from '../../util/parse';
import Button from '../common/Button';
import NumberField from '../common/NumberField';
import SelectField from '../common/SelectField';
import TextField from '../common/TextField';

export const OBSTACLE_KIND_LABELS: Record<ObstacleKind, string> = {
    pillar: '기둥',
    builtin: '붙박이',
    other: '기타',
};

const KIND_OPTIONS = (Object.keys(OBSTACLE_KIND_LABELS) as ObstacleKind[]).map(value => ({
    value,
    label: OBSTACLE_KIND_LABELS[value],
}));

interface ObstacleFormProps {
    obstacle: Obstacle;
    actions: Pick<RoomActions, 'updateObstacle' | 'deleteObstacle'>;
}

const ObstacleForm: React.FC<ObstacleFormProps> = ({ obstacle, actions }) => {
    const { showToast } = useToast();
    const [xText, setXText] = useState(String(obstacle.x));
    const [yText, setYText] = useState(String(obstacle.y));
    const [widthText, setWidthText] = useState(String(obstacle.width));
    const [depthText, setDepthText] = useState(String(obstacle.depth));
    const [kind, setKind] = useState<ObstacleKind>(obstacle.kind);
    const [label, setLabel] = useState(obstacle.label);

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();

        const x = parseInteger(xText);
        const y = parseInteger(yText);
        const width = parseInteger(widthText);
        const depth = parseInteger(depthText);
        if (x === null || y === null || width === null || depth === null) {
            showToast(getFailureMessage('invalid-value'), 'error');
            return;
        }

        actions.updateObstacle(obstacle.id, { x, y, width, depth, kind, label: label.trim() });
    };

    return (
        <form onSubmit={handleSubmit} className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
                <NumberField label="x (왼쪽)" unit="cm" value={xText} onChange={setXText} />
                <NumberField label="y (위쪽)" unit="cm" value={yText} onChange={setYText} />
                <NumberField label="가로" unit="cm" value={widthText} onChange={setWidthText} />
                <NumberField label="세로" unit="cm" value={depthText} onChange={setDepthText} />
            </div>
            <SelectField label="종류" value={kind} onChange={setKind} options={KIND_OPTIONS} />
            <TextField label="이름 (선택)" value={label} onChange={setLabel} maxLength={OBSTACLE_LABEL_MAX} />
            <div className="flex gap-2">
                <Button type="submit" variant="primary" size="sm" className="flex-1">
                    적용
                </Button>
                <Button size="sm" variant="danger" onClick={() => actions.deleteObstacle(obstacle.id)}>
                    삭제
                </Button>
            </div>
        </form>
    );
};

export default ObstacleForm;
