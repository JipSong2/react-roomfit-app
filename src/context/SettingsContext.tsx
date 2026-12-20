// src/context/SettingsContext.tsx
// 주요 기능: 에디터 설정(격자 표시·간격, 가장자리 자석, 치수·이름 표시)을 앱 전체에서 쓰고, 바꾸면 저장하는 Context
// 적용 개념: Context + useState, useRef(최신 값 기억), 비동기 불러오기(useEffect), 저장 실패 안내(토스트)
// 상호작용 연계: 앱을 열 때 저장소에서 설정을 읽어 오고(FR-SAV-07), 에디터 도구 모음의 설정 창이 updateSettings로 값을 바꿈.
//               캔버스·격자·가장자리 자석이 settings를 읽어서 동작을 정함. 설정은 모든 방이 공유함.
//               선택한 색 테마(settings.theme)와 화면 스타일(settings.surface)은 여기서 <html>의 CSS 변수와 data-surface 속성으로 적용함 (data/themes.ts, FR-UI-06).
//
// 설정을 다 읽어 올 때까지는 화면을 보여주지 않음 (기본값으로 먼저 그렸다가 바뀌는 깜빡임과, 기본값으로 저장된 값을 덮어쓰는 일을 막기 위해)

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Settings } from '../types/domain';
import { THEME_VARIABLE_NAMES, getSurfaceTokens, getThemeVariables } from '../data/themes';
import { parseSettings } from '../domain/schema';
import { repositories } from '../storage';
import { getSaveFailureMessage } from '../storage/messages';
import { useToast } from './ToastContext';

interface SettingsContextValue {
    settings: Settings;
    updateSettings: (patch: Partial<Omit<Settings, 'schemaVersion'>>) => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
    const { showToast } = useToast();
    const [settings, setSettings] = useState<Settings>(() => parseSettings(undefined));
    const [isReady, setIsReady] = useState(false);
    const latest = useRef(settings); // 연달아 바꿔도 최신 값을 기준으로 저장하기 위함

    useEffect(() => {
        let cancelled = false;

        repositories.settings
            .load()
            .then(loaded => {
                if (cancelled) return;
                latest.current = loaded;
                setSettings(loaded);
            })
            .catch(() => undefined) // 읽기에 실패하면 기본값으로 계속함
            .finally(() => {
                if (!cancelled) setIsReady(true);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    // 선택한 테마(주 색상)와 화면 스타일(바탕·글자)을 <html>에 적용: Tailwind의 brand·slate 색 변수를 덮어쓰므로 bg-brand-600, text-slate-500 같은
    // 모든 클래스가 한꺼번에 바뀜. 스타일을 바꿀 때 이전 스타일의 변수가 남지 않도록, 이번에 값이 없는 변수는 지움
    useEffect(() => {
        const root = document.documentElement;
        const variables = getThemeVariables(settings.theme, settings.surface);
        for (const name of THEME_VARIABLE_NAMES) {
            const value = variables[name];
            if (value) root.style.setProperty(name, value);
            else root.style.removeProperty(name);
        }
        root.dataset.theme = settings.theme;
        root.dataset.surface = settings.surface;
        root.style.colorScheme = getSurfaceTokens(settings.theme, settings.surface).colorScheme; // 스크롤바·선택 상자 같은 브라우저 기본 컨트롤도 밝기를 맞춤
    }, [settings.theme, settings.surface]);

    const updateSettings = useCallback(
        (patch: Partial<Omit<Settings, 'schemaVersion'>>) => {
            const next = { ...latest.current, ...patch };
            latest.current = next;
            setSettings(next);

            void repositories.settings.save(next).then(result => {
                if (!result.ok) showToast(getSaveFailureMessage(result.reason), 'error');
            });
        },
        [showToast]
    );

    const value = useMemo(() => ({ settings, updateSettings }), [settings, updateSettings]);

    return (
        <SettingsContext.Provider value={value}>
            {isReady ? (
                children
            ) : (
                <p role="status" className="p-8 text-center text-slate-500">
                    불러오는 중이에요…
                </p>
            )}
        </SettingsContext.Provider>
    );
};

export const useSettings = (): SettingsContextValue => {
    const context = useContext(SettingsContext);
    if (!context) {
        throw new Error('useSettings는 SettingsProvider 안에서만 사용할 수 있어요.');
    }
    return context;
};
