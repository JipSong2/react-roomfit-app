// src/components/editor/RoomSettingsPanel.tsx
// 주요 기능: 방 설정 모드의 오른쪽 패널 - 방 크기 변경, 배치 불가 구역(그리기 도구·숫자로 추가·목록·편집), 문·창문(목록·추가·편집) (FR-ROOM-03·04·05)
// 적용 개념: Context(에디터 상태), 렌더 중 상태 동기화(되돌리기로 방 크기가 바뀌면 입력칸도), key로 폼 초기화, details/summary(접기), 접근성(aria-pressed)
// 상호작용 연계: 모든 변경은 useRoomActions(domain/commands 검사 + 이유 안내)를 거침. 구역은 캔버스에서 그려서도 추가하고(useRoomDraw),
//               문·창문은 캔버스에서 끌지 않고 이 패널의 폼으로만 추가·수정함(설계서 9.5). 방 크기를 줄여 항목이 잘리면 거부하고 개수를 안내함.

import { useState } from 'react';
import type { Obstacle } from '../../types/domain';
import { findFreeSpot } from '../../domain/placement';
import { FREE_SPOT_MIN_STEP } from '../../domain/constants';
import { useEditor } from '../../state/EditorContext';
import { useToast } from '../../context/ToastContext';
import { getFailureMessage } from '../../domain/messages';
import { useRoomActions } from '../../hooks/useRoomActions';
import { createId } from '../../util/id';
import { parseInteger } from '../../util/parse';
import { validateRoomSize } from '../../util/roomInput';
import Button from '../common/Button';
import NumberField from '../common/NumberField';
import ObstacleForm, { OBSTACLE_KIND_LABELS } from './ObstacleForm';
import OpeningForm, { WALL_LABELS } from './OpeningForm';

export type RoomTool = 'select' | 'draw';

interface RoomSettingsPanelProps {
    tool: RoomTool;
    onToolChange: (tool: RoomTool) => void;
}

// 숫자로 추가할 때 시도하는 기본 구역 크기 (자리가 없으면 더 작은 크기로)
const NEW_OBSTACLE_SIZES = [100, 50];

const listButton = (selected: boolean): string =>
    `w-full rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors ${
        selected ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
    }`;

const RoomSettingsPanel: React.FC<RoomSettingsPanelProps> = ({ tool, onToolChange }) => {
    const { state, dispatch, doc } = useEditor();
    const actions = useRoomActions();
    const { showToast } = useToast();
    const { room } = doc;

    // ── 방 크기 ──
    const [widthText, setWidthText] = useState(String(room.width));
    const [depthText, setDepthText] = useState(String(room.depth));
    const [synced, setSynced] = useState({ width: room.width, depth: room.depth });
    if (synced.width !== room.width || synced.depth !== room.depth) {
        // 적용·되돌리기 등으로 방 크기가 바뀌면 입력칸도 새 값으로 (렌더 중 동기화)
        setSynced({ width: room.width, depth: room.depth });
        setWidthText(String(room.width));
        setDepthText(String(room.depth));
    }

    const handleResize = () => {
        const width = parseInteger(widthText);
        const depth = parseInteger(depthText);
        const error = validateRoomSize(width, '가로') ?? validateRoomSize(depth, '세로');
        if (error || width === null || depth === null) {
            showToast(error ?? getFailureMessage('invalid-value'), 'error');
            return;
        }
        if (!actions.resize(width, depth)) {
            // 거부되면 입력칸을 현재 방 크기로 되돌림
            setWidthText(String(room.width));
            setDepthText(String(room.depth));
        }
    };

    // ── 배치 불가 구역 ──
    const selection = state.selection;
    const selectedObstacle = selection?.kind === 'obstacle' ? room.obstacles.find(o => o.id === selection.id) : undefined;
    const selectedOpening = selection?.kind === 'opening' ? room.openings.find(o => o.id === selection.id) : undefined;

    const select = (kind: 'obstacle' | 'opening', id: string) => dispatch({ type: 'SELECT', selection: { kind, id } });

    // 숫자로 추가: 가구·다른 막힌 영역과 겹치지 않는 빈 자리에 기본 크기 구역을 만들고, 선택해서 바로 숫자를 고칠 수 있게 함
    const handleAddObstacleByNumber = () => {
        for (const size of NEW_OBSTACLE_SIZES) {
            const spot = findFreeSpot(
                { width: size, depth: size },
                false,
                { room, items: doc.items },
                undefined,
                FREE_SPOT_MIN_STEP
            );
            if (!spot) continue;

            const obstacle: Obstacle = { id: createId(), x: spot.x, y: spot.y, width: size, depth: size, kind: 'other', label: '' };
            if (actions.addObstacle(obstacle)) onToolChange('select');
            return;
        }
        showToast(getFailureMessage('no-space'), 'error');
    };

    const sectionTitle = 'text-sm font-bold text-slate-900';

    return (
        <div className="space-y-6">
            <section aria-labelledby="room-size-title">
                <h2 id="room-size-title" className={sectionTitle}>
                    방 크기 변경
                </h2>
                <p className="mt-1 text-xs text-slate-500">왼쪽 위 모서리는 고정돼요. 줄였을 때 잘리는 항목이 있으면 변경되지 않아요.</p>
                <div className="mt-2 grid grid-cols-2 gap-3">
                    <NumberField label="가로" unit="cm" value={widthText} onChange={setWidthText} onEnter={handleResize} />
                    <NumberField label="세로" unit="cm" value={depthText} onChange={setDepthText} onEnter={handleResize} />
                </div>
                <Button size="sm" className="mt-2 w-full" onClick={handleResize}>
                    크기 적용
                </Button>
            </section>

            <section aria-labelledby="obstacle-title">
                <h2 id="obstacle-title" className={sectionTitle}>
                    배치 불가 구역
                </h2>
                <p className="mt-1 text-xs text-slate-500">기둥, 붙박이장, L자 방의 잘린 모서리처럼 가구를 놓을 수 없는 곳이에요.</p>

                <div className="mt-2 grid grid-cols-2 gap-2">
                    <Button
                        size="sm"
                        variant={tool === 'draw' ? 'primary' : 'secondary'}
                        aria-pressed={tool === 'draw'}
                        onClick={() => onToolChange(tool === 'draw' ? 'select' : 'draw')}
                    >
                        {tool === 'draw' ? '그리는 중… (끄기)' : '구역 그리기'}
                    </Button>
                    <Button size="sm" onClick={handleAddObstacleByNumber}>
                        숫자로 추가
                    </Button>
                </div>
                {tool === 'draw' && (
                    <p className="mt-1 text-xs text-brand-700">방 바닥을 끌어서 그려요. Esc로 취소할 수 있어요.</p>
                )}

                {room.obstacles.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">아직 구역이 없어요.</p>
                ) : (
                    <ul className="mt-2 space-y-1">
                        {room.obstacles.map((obstacle, index) => (
                            <li key={obstacle.id}>
                                <button
                                    type="button"
                                    aria-pressed={selectedObstacle?.id === obstacle.id}
                                    onClick={() => select('obstacle', obstacle.id)}
                                    className={listButton(selectedObstacle?.id === obstacle.id)}
                                >
                                    구역 {index + 1} · {obstacle.label || OBSTACLE_KIND_LABELS[obstacle.kind]} · {obstacle.width}×
                                    {obstacle.depth}cm
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                {selectedObstacle && (
                    <ObstacleForm
                        // 값이 바뀌면(드래그, 되돌리기 등) 폼을 새 값으로 다시 시작
                        key={`${selectedObstacle.id}:${selectedObstacle.x}:${selectedObstacle.y}:${selectedObstacle.width}:${selectedObstacle.depth}:${selectedObstacle.kind}:${selectedObstacle.label}`}
                        obstacle={selectedObstacle}
                        actions={actions}
                    />
                )}
            </section>

            <section aria-labelledby="opening-title">
                <h2 id="opening-title" className={sectionTitle}>
                    문·창문
                </h2>
                <p className="mt-1 text-xs text-slate-500">문은 열리는 자리(너비×너비)에 가구를 놓을 수 없어요. 창문은 표시만 해요.</p>

                {room.openings.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">아직 문·창문이 없어요.</p>
                ) : (
                    <ul className="mt-2 space-y-1">
                        {room.openings.map(opening => (
                            <li key={opening.id}>
                                <button
                                    type="button"
                                    aria-pressed={selectedOpening?.id === opening.id}
                                    onClick={() => select('opening', opening.id)}
                                    className={listButton(selectedOpening?.id === opening.id)}
                                >
                                    {opening.kind === 'door' ? '문' : '창문'} · {WALL_LABELS[opening.wall]} · 위치 {opening.offset} · 너비{' '}
                                    {opening.width}cm
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                {selectedOpening && (
                    <OpeningForm
                        key={`${selectedOpening.id}:${selectedOpening.kind}:${selectedOpening.wall}:${selectedOpening.offset}:${selectedOpening.width}:${selectedOpening.hinge}`}
                        initial={selectedOpening}
                        onSubmit={values => actions.updateOpening(selectedOpening.id, values)}
                        onDelete={() => actions.deleteOpening(selectedOpening.id)}
                    />
                )}

                <details className="mt-3 rounded-lg border border-slate-200 p-2">
                    <summary className="cursor-pointer text-sm font-medium text-slate-700">문·창문 추가</summary>
                    <OpeningForm onSubmit={values => actions.addOpening({ id: createId(), ...values })} />
                </details>
            </section>
        </div>
    );
};

export default RoomSettingsPanel;
