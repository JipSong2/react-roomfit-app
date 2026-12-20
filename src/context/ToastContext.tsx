// src/context/ToastContext.tsx
// 주요 기능: 화면 구석에 잠깐 떴다 사라지는 알림(토스트)을 어디서든 띄울 수 있게 해주는 Context
// 적용 개념: createContext / useContext, useState, useRef(타이머 관리), useCallback·useMemo, 정리(cleanup)
// 상호작용 연계: 규칙 위반 안내, 저장 실패, 복사 완료 등 짧은 알림에 사용 (FR-UI-05).
//               알림을 실제로 그리는 것은 components/common/ToastHost.tsx이고, Provider가 함께 렌더링함.
//
// 사용 예시: const { showToast } = useToast();  showToast('방을 삭제했어요', 'success');
// 동작: 성공·안내는 4초, 오류는 6초 뒤에 자동으로 사라짐 / 동시에 최대 4개까지 보임(넘으면 가장 오래된 것부터 제거)

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import ToastHost from '../components/common/ToastHost';
import { createId } from '../util/id';

export type ToastKind = 'info' | 'success' | 'error';

export interface Toast {
    id: string;
    message: string;
    kind: ToastKind;
}

interface ToastContextValue {
    showToast: (message: string, kind?: ToastKind) => void;
    dismissToast: (id: string) => void;
}

const MAX_TOASTS = 4;
const DURATION_MS: Record<ToastKind, number> = { info: 4000, success: 4000, error: 6000 };

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

    const dismissToast = useCallback((id: string) => {
        const timer = timers.current.get(id);
        if (timer !== undefined) clearTimeout(timer);
        timers.current.delete(id);
        setToasts(prev => prev.filter(toast => toast.id !== id));
    }, []);

    const showToast = useCallback(
        (message: string, kind: ToastKind = 'info') => {
            const id = createId();
            setToasts(prev => [...prev, { id, message, kind }].slice(-MAX_TOASTS));
            timers.current.set(id, setTimeout(() => dismissToast(id), DURATION_MS[kind]));
        },
        [dismissToast]
    );

    // 화면이 사라질 때 남은 타이머를 모두 정리
    useEffect(() => {
        const activeTimers = timers.current;
        return () => {
            activeTimers.forEach(timer => clearTimeout(timer));
            activeTimers.clear();
        };
    }, []);

    const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

    return (
        <ToastContext.Provider value={value}>
            {children}
            <ToastHost toasts={toasts} onDismiss={dismissToast} />
        </ToastContext.Provider>
    );
};

export const useToast = (): ToastContextValue => {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast는 ToastProvider 안에서만 사용할 수 있어요.');
    }
    return context;
};
