// src/components/editor/SettingsPopover.tsx
// 주요 기능: 도구 모음의 '설정' 버튼과 펼쳐지는 설정 창 - 격자 표시·간격, 가장자리 자석, 치수 표시, 가구 이름 표시
// 적용 개념: 제어 컴포넌트(체크박스·셀렉트), useState(열림), useEffect(바깥 클릭·ESC로 닫기), aria-expanded
// 상호작용 연계: useSettings의 settings/updateSettings를 읽고 씀. 바꾸면 바로 화면에 반영되고 저장됨(모든 방 공유).
//               가장자리 자석·격자 스냅의 실제 동작은 5단계(드래그 이동)에서 연결됨.

import { useEffect, useId, useRef, useState } from 'react';
import { GRID_SIZES } from '../../domain/constants';
import { useSettings } from '../../context/SettingsContext';
import Button from '../common/Button';

const SettingsPopover: React.FC = () => {
    const { settings, updateSettings } = useSettings();
    const [isOpen, setIsOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const panelId = useId();

    // 바깥을 누르거나 ESC를 누르면 닫음
    useEffect(() => {
        if (!isOpen) return;

        const handlePointerDown = (event: PointerEvent) => {
            if (rootRef.current && !rootRef.current.contains(event.target as Node)) setIsOpen(false);
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsOpen(false);
        };

        document.addEventListener('pointerdown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('pointerdown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    const checkboxClass = 'flex cursor-pointer items-center gap-2 text-sm text-slate-700';

    return (
        <div ref={rootRef} className="relative">
            <Button size="sm" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setIsOpen(open => !open)}>
                설정
            </Button>

            {isOpen && (
                <div
                    id={panelId}
                    role="group"
                    aria-label="에디터 설정"
                    className="absolute right-0 z-30 mt-2 w-64 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
                >
                    <label className={checkboxClass}>
                        <input
                            type="checkbox"
                            checked={settings.gridEnabled}
                            onChange={event => updateSettings({ gridEnabled: event.target.checked })}
                        />
                        격자 표시·스냅
                    </label>

                    <label className="flex items-center justify-between gap-2 text-sm text-slate-700">
                        격자 간격
                        <select
                            value={settings.gridSize}
                            disabled={!settings.gridEnabled}
                            onChange={event => updateSettings({ gridSize: Number(event.target.value) as typeof settings.gridSize })}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm disabled:bg-slate-100 disabled:text-slate-400"
                        >
                            {GRID_SIZES.map(size => (
                                <option key={size} value={size}>
                                    {size}cm
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className={checkboxClass}>
                        <input
                            type="checkbox"
                            checked={settings.edgeSnapEnabled}
                            onChange={event => updateSettings({ edgeSnapEnabled: event.target.checked })}
                        />
                        벽·가구 가장자리에 붙이기
                    </label>

                    <label className={checkboxClass}>
                        <input
                            type="checkbox"
                            checked={settings.showDimensions}
                            onChange={event => updateSettings({ showDimensions: event.target.checked })}
                        />
                        방 크기 표시
                    </label>

                    <label className={checkboxClass}>
                        <input
                            type="checkbox"
                            checked={settings.showLabels}
                            onChange={event => updateSettings({ showLabels: event.target.checked })}
                        />
                        가구 이름 표시
                    </label>
                </div>
            )}
        </div>
    );
};

export default SettingsPopover;
