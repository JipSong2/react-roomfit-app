// src/pages/NewRoomPage.tsx (방 만들기 `/new`)
// 주요 기능: 이름과 가로·세로를 직접 입력하거나 시작 템플릿(원룸·거실·침실·L자 거실)을 골라 새 방을 만듦 (FR-ROOM-01·02)
// 적용 개념: 제어 컴포넌트와 폼 제출, 파생 값으로 입력 검증(오류·버튼 비활성), useNavigate(만든 뒤 에디터로 이동),
//           라디오 그룹(접근성), 비동기 저장과 실패 처리
// 상호작용 연계: 검증은 util/roomInput.ts, 방 데이터는 domain/schema(createEmptyDocument)와 data/templates(instantiateTemplate)로 만들고,
//               storage의 repositories.rooms에 저장한 뒤 '/editor/:roomId'로 이동. 취소하면 '/'로.

import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MAX_ROOMS, ROOM_NAME_MAX } from '../domain/constants';
import { createEmptyDocument } from '../domain/schema';
import { TEMPLATES, getTemplateById, instantiateTemplate } from '../data/templates';
import { useToast } from '../context/ToastContext';
import { repositories } from '../storage';
import { getSaveFailureMessage } from '../storage/messages';
import { createId } from '../util/id';
import { parseInteger } from '../util/parse';
import { validateRoomName, validateRoomSize } from '../util/roomInput';
import Button, { buttonClass } from '../components/common/Button';
import NumberField from '../components/common/NumberField';
import TextField from '../components/common/TextField';
import RoomPreview from '../components/scene/RoomPreview';

// 템플릿 미리보기용 데이터: 한 번만 만들어 두고 계속 사용 (미리보기 전용이라 ID는 순번이면 충분)
const makeCounter = () => {
    let n = 0;
    return () => `preview-${++n}`;
};
const TEMPLATE_PREVIEWS = TEMPLATES.map(template => ({ template, ...instantiateTemplate(template, makeCounter()) }));

const CUSTOM = 'custom'; // 시작 방식: 직접 입력

interface StartOptionProps {
    value: string;
    checked: boolean;
    onSelect: (value: string) => void;
    title: string;
    subtitle: string;
    preview: ReactNode;
}

// 시작 방식 카드 하나. 실제 라디오 버튼은 화면에서 숨기고(sr-only) 카드 모양으로 선택 상태를 보여줌
const StartOption: React.FC<StartOptionProps> = ({ value, checked, onSelect, title, subtitle, preview }) => (
    <label className="block cursor-pointer">
        <input
            type="radio"
            name="start-mode"
            value={value}
            checked={checked}
            onChange={() => onSelect(value)}
            className="peer sr-only"
        />
        <div className="rounded-xl border border-slate-200 bg-white p-3 transition-colors hover:border-slate-300 peer-checked:border-brand-500 peer-checked:ring-2 peer-checked:ring-brand-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500">
            <div className="h-28 w-full rounded-lg bg-slate-50">{preview}</div>
            <p className="mt-2 text-sm font-bold text-slate-900">{title}</p>
            <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
    </label>
);

const NewRoomPage: React.FC = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();

    const [name, setName] = useState('');
    const [mode, setMode] = useState<string>(CUSTOM); // 'custom' 또는 템플릿 id
    const [widthText, setWidthText] = useState('360');
    const [depthText, setDepthText] = useState('600');
    const [isSaving, setIsSaving] = useState(false);

    // ── 파생 값: 입력으로부터 계산하는 값은 따로 state로 두지 않음 ──
    const template = mode === CUSTOM ? null : (getTemplateById(mode) ?? null);
    const width = template ? template.room.width : parseInteger(widthText);
    const depth = template ? template.room.depth : parseInteger(depthText);

    const nameError = validateRoomName(name);
    const widthError = template ? null : validateRoomSize(width, '가로');
    const depthError = template ? null : validateRoomSize(depth, '세로');
    const isValid = nameError === null && widthError === null && depthError === null;

    // 직접 입력 카드의 미리보기: 올바른 크기면 그 크기로, 아니면 기본 크기로 보여줌
    const customRoom = {
        width: widthError === null && width !== null ? width : 360,
        depth: depthError === null && depth !== null ? depth : 600,
        obstacles: [],
        openings: [],
    };

    // 템플릿을 고르면 이름이 비어 있을 때 템플릿 이름을 채워 줌
    const handleSelectMode = (next: string) => {
        setMode(next);
        const picked = getTemplateById(next);
        if (picked && name.trim() === '') setName(picked.name);
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (!isValid || isSaving || width === null || depth === null) return;

        setIsSaving(true);
        try {
            const existing = await repositories.rooms.listRooms();
            if (existing.length >= MAX_ROOMS) {
                showToast(`방은 ${MAX_ROOMS}개까지 만들 수 있어요. 안 쓰는 방을 삭제해 주세요.`, 'error');
                return;
            }

            const id = createId();
            const empty = createEmptyDocument(id, name.trim(), width, depth, new Date().toISOString());
            // 템플릿이면 구역·문·창문·시작 가구를 새 ID로 채움 (직접 입력이면 빈 방)
            const doc = template ? { ...empty, ...instantiateTemplate(template, createId) } : empty;

            const result = await repositories.rooms.saveRoom(doc);
            if (!result.ok) {
                showToast(getSaveFailureMessage(result.reason), 'error');
                return;
            }

            navigate(`/editor/${id}`);
        } catch {
            showToast('방을 만들지 못했어요. 다시 시도해 주세요.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
            <h1 className="text-2xl font-bold text-slate-900">새 방 만들기</h1>
            <p className="mt-1 text-sm text-slate-500">이름과 크기를 정하거나, 템플릿으로 빠르게 시작해 보세요.</p>

            <form onSubmit={event => void handleSubmit(event)} className="mt-6 space-y-6">
                <TextField
                    label="방 이름"
                    value={name}
                    onChange={setName}
                    maxLength={ROOM_NAME_MAX}
                    placeholder="예: 내 원룸"
                    // 비워 둔 상태는 오류 대신 안내만 보여주고, 만들기 버튼을 비활성화함
                    error={name.length > 0 ? nameError : null}
                    hint={`1~${ROOM_NAME_MAX}자로 입력해 주세요.`}
                />

                <fieldset>
                    <legend className="text-sm font-medium text-slate-700">시작 방식</legend>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                        <StartOption
                            value={CUSTOM}
                            checked={mode === CUSTOM}
                            onSelect={handleSelectMode}
                            title="직접 입력"
                            subtitle="빈 방에서 시작"
                            preview={
                                <RoomPreview
                                    room={customRoom}
                                    items={[]}
                                    ariaLabel="직접 입력한 크기의 빈 방 미리보기"
                                    className="h-full w-full"
                                />
                            }
                        />
                        {TEMPLATE_PREVIEWS.map(({ template: t, room, items }) => (
                            <StartOption
                                key={t.id}
                                value={t.id}
                                checked={mode === t.id}
                                onSelect={handleSelectMode}
                                title={t.name}
                                subtitle={`${t.room.width}×${t.room.depth} cm`}
                                preview={
                                    <RoomPreview
                                        room={room}
                                        items={items}
                                        ariaLabel={`${t.name} 템플릿 미리보기`}
                                        className="h-full w-full"
                                    />
                                }
                            />
                        ))}
                    </div>
                    {template && <p className="mt-2 text-sm text-slate-600">{template.description}</p>}
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                    <NumberField
                        label="가로"
                        unit="cm"
                        value={template ? String(template.room.width) : widthText}
                        onChange={setWidthText}
                        error={widthError}
                        disabled={template !== null}
                        hint={template ? '템플릿 크기예요. 만든 뒤에 바꿀 수 있어요.' : undefined}
                    />
                    <NumberField
                        label="세로"
                        unit="cm"
                        value={template ? String(template.room.depth) : depthText}
                        onChange={setDepthText}
                        error={depthError}
                        disabled={template !== null}
                    />
                </div>

                <div className="flex justify-end gap-2">
                    <Link to="/" className={buttonClass('secondary')}>
                        취소
                    </Link>
                    <Button type="submit" variant="primary" disabled={!isValid || isSaving}>
                        {isSaving ? '만드는 중…' : '만들기'}
                    </Button>
                </div>
            </form>
        </div>
    );
};

export default NewRoomPage;
