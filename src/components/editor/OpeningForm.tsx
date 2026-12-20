// src/components/editor/OpeningForm.tsx
// 주요 기능: 문·창문을 추가하거나 수정하는 폼 - 종류, 벽(위/오른쪽/아래/왼쪽), 위치(벽 시작점에서의 거리), 너비, 문의 경첩 위치 (FR-ROOM-05)
// 적용 개념: 제어 컴포넌트 폼, form 제출(Enter로도 적용), 종류를 바꾸면 기본 너비도 함께 바꿈(문 90 / 창문 150)
// 상호작용 연계: RoomSettingsPanel이 '추가'(initial 없음)와 '수정'(선택한 개구부) 두 곳에서 사용. 규칙 판정(너비 범위, 벽 길이, 같은 벽 겹침,
//               문 열림 영역이 방 안·가구와 안 부딪힘)은 useRoomActions의 commands 검사가 하고 이유를 안내함.
//               위치는 top·bottom 벽은 왼쪽 끝, left·right 벽은 위쪽 끝에서의 거리.

import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Opening, OpeningKind, WallSide } from '../../types/domain';
import { DOOR_DEFAULT, WINDOW_DEFAULT } from '../../domain/constants';
import { getFailureMessage } from '../../domain/messages';
import { useToast } from '../../context/ToastContext';
import { parseInteger } from '../../util/parse';
import Button from '../common/Button';
import NumberField from '../common/NumberField';
import SelectField from '../common/SelectField';

export const WALL_LABELS: Record<WallSide, string> = {
    top: '위쪽 벽',
    right: '오른쪽 벽',
    bottom: '아래쪽 벽',
    left: '왼쪽 벽',
};

const WALL_OPTIONS = (Object.keys(WALL_LABELS) as WallSide[]).map(value => ({ value, label: WALL_LABELS[value] }));
const KIND_OPTIONS: { value: OpeningKind; label: string }[] = [
    { value: 'door', label: '문' },
    { value: 'window', label: '창문' },
];
const HINGE_OPTIONS: { value: Opening['hinge']; label: string }[] = [
    { value: 'start', label: '시작쪽 (위치가 작은 쪽)' },
    { value: 'end', label: '끝쪽' },
];

const defaultWidth = (kind: OpeningKind): number => (kind === 'door' ? DOOR_DEFAULT : WINDOW_DEFAULT);

export type OpeningValues = Omit<Opening, 'id'>;

interface OpeningFormProps {
    initial?: Opening; // 있으면 수정, 없으면 추가
    onSubmit: (values: OpeningValues) => boolean; // 성공하면 true
    onDelete?: () => void;
}

const OpeningForm: React.FC<OpeningFormProps> = ({ initial, onSubmit, onDelete }) => {
    const { showToast } = useToast();
    const [kind, setKind] = useState<OpeningKind>(initial?.kind ?? 'door');
    const [wall, setWall] = useState<WallSide>(initial?.wall ?? 'bottom');
    const [offsetText, setOffsetText] = useState(String(initial?.offset ?? 40));
    const [widthText, setWidthText] = useState(String(initial?.width ?? DOOR_DEFAULT));
    const [hinge, setHinge] = useState<Opening['hinge']>(initial?.hinge ?? 'start');

    // 종류를 바꾸면, 너비를 아직 기본값 그대로일 때만 새 종류의 기본값으로 바꿈 (직접 입력한 값은 유지)
    const handleKindChange = (next: OpeningKind) => {
        if (parseInteger(widthText) === defaultWidth(kind)) setWidthText(String(defaultWidth(next)));
        setKind(next);
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();

        const offset = parseInteger(offsetText);
        const width = parseInteger(widthText);
        if (offset === null || width === null) {
            showToast(getFailureMessage('invalid-value'), 'error');
            return;
        }

        onSubmit({ kind, wall, offset, width, hinge });
    };

    return (
        <form onSubmit={handleSubmit} className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
                <SelectField label="종류" value={kind} onChange={handleKindChange} options={KIND_OPTIONS} />
                <SelectField label="벽" value={wall} onChange={setWall} options={WALL_OPTIONS} />
                <NumberField label="위치" unit="cm" value={offsetText} onChange={setOffsetText} hint="벽 시작점에서의 거리" />
                <NumberField label="너비" unit="cm" value={widthText} onChange={setWidthText} />
            </div>
            {kind === 'door' && <SelectField label="문 경첩" value={hinge} onChange={setHinge} options={HINGE_OPTIONS} />}
            <div className="flex gap-2">
                <Button type="submit" variant="primary" size="sm" className="flex-1">
                    {initial ? '적용' : '추가'}
                </Button>
                {onDelete && (
                    <Button size="sm" variant="danger" onClick={onDelete}>
                        삭제
                    </Button>
                )}
            </div>
        </form>
    );
};

export default OpeningForm;
