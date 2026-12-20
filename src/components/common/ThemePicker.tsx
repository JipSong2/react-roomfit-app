// src/components/common/ThemePicker.tsx
// 주요 기능: 모든 화면 상단 헤더의 '테마' 버튼과 펼쳐지는 목록 - ① 색 테마(청록·밝은 우드·모노톤·파스텔 라벤더·파스텔 핑크) ② 화면 스타일(밝게·패널 색조·색조·다크)을 따로 고름 (FR-UI-06)
// 적용 개념: Context(설정), 팝오버(바깥 클릭·Esc로 닫기), aria-expanded·aria-pressed, 색 견본은 데이터에서 직접 가져와 현재 테마와 무관하게 표시
// 상호작용 연계: 고른 값은 SettingsContext가 저장하고 <html>에 적용함(모든 방과 화면에서 공유). 팔레트와 스타일 색은 data/themes.ts.
//               조합을 비교해 볼 수 있도록 고른 뒤에도 목록은 열려 있고, 바깥을 누르거나 Esc로 닫음. 스타일 카드의 작은 화면 배치도(SurfacePreview)는
//               '어디가 칠해지는지'를 보여줌. 가구 색과 방 바닥, PNG 내보내기에는 영향이 없음.

import { useEffect, useId, useRef, useState } from 'react';
import { SURFACES, THEMES } from '../../data/themes';
import type { Theme } from '../../data/themes';
import { useSettings } from '../../context/SettingsContext';
import SurfacePreview from './SurfacePreview';

// 견본: 팔레트의 연한 색(100) · 대표 색(500) · 진한 색(700)을 점 세 개로
const Swatch: React.FC<{ theme: Theme }> = ({ theme }) => (
    <span aria-hidden="true" className="flex shrink-0 -space-x-1">
        {[1, 5, 7].map(index => (
            <span key={index} className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: theme.palette[index] }} />
        ))}
    </span>
);

const ThemePicker: React.FC = () => {
    const { settings, updateSettings } = useSettings();
    const [isOpen, setIsOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const panelId = useId();

    const current = THEMES.find(theme => theme.id === settings.theme) ?? THEMES[0];

    // 바깥을 누르거나 Esc를 누르면 닫음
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

    const heading = 'px-1 text-xs font-bold text-slate-500';

    return (
        <div ref={rootRef} className="relative">
            <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setIsOpen(open => !open)}
                className="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-brand-500 hover:text-brand-700"
            >
                <Swatch theme={current} />
                테마
            </button>

            {isOpen && (
                <div
                    id={panelId}
                    role="group"
                    aria-label="테마 설정"
                    className="absolute right-0 z-50 mt-2 w-80 space-y-4 rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
                >
                    <section aria-label="색 테마" className="space-y-1">
                        <h2 className={heading}>색 테마</h2>
                        {THEMES.map(theme => {
                            const selected = theme.id === settings.theme;
                            return (
                                <button
                                    key={theme.id}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => updateSettings({ theme: theme.id })}
                                    className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                                        selected ? 'bg-brand-100 font-medium text-brand-800' : 'text-slate-700 hover:bg-slate-100'
                                    }`}
                                >
                                    <Swatch theme={theme} />
                                    <span className="flex-1">{theme.name}</span>
                                    {selected && <span aria-hidden="true">✓</span>}
                                </button>
                            );
                        })}
                    </section>

                    <section aria-label="화면 스타일" className="space-y-1.5">
                        <h2 className={heading}>화면 스타일</h2>
                        <div className="grid grid-cols-2 gap-2">
                            {SURFACES.map(surface => {
                                const selected = surface.id === settings.surface;
                                return (
                                    <button
                                        key={surface.id}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => updateSettings({ surface: surface.id })}
                                        className={`rounded-lg border p-1.5 text-left transition-colors ${
                                            selected ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-200' : 'border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        <SurfacePreview themeId={settings.theme} surfaceId={surface.id} />
                                        <span className="mt-1 flex items-center justify-between text-sm font-medium text-slate-800">
                                            {surface.name}
                                            {selected && <span aria-hidden="true">✓</span>}
                                        </span>
                                        <span className="block text-[11px] leading-tight text-slate-500">{surface.description}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <p className="px-1 text-[11px] text-slate-400">가구 색과 방 바닥, 저장하는 이미지(PNG)는 바뀌지 않아요.</p>
                </div>
            )}
        </div>
    );
};

export default ThemePicker;
