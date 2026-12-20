// src/components/common/ToastHost.tsx
// 주요 기능: 토스트 알림 목록을 화면 오른쪽 아래에 그림 (색은 종류별로 다름, 닫기 버튼 있음)
// 적용 개념: 목록 렌더링(key), 접근성(aria-live로 스크린 리더가 읽어줌), Tailwind CSS
// 상호작용 연계: context/ToastContext.tsx의 ToastProvider가 이 컴포넌트에 알림 목록을 넘겨 그림.
//               색만으로 구분하지 않도록 종류마다 앞에 표시 글자를 붙임.

import type { Toast, ToastKind } from '../../context/ToastContext';

interface ToastHostProps {
    toasts: Toast[];
    onDismiss: (id: string) => void;
}

const KIND_STYLES: Record<ToastKind, { box: string; mark: string }> = {
    info: { box: 'border-slate-300 bg-white text-slate-800', mark: '안내' },
    success: { box: 'border-brand-300 bg-brand-50 text-brand-900', mark: '완료' },
    error: { box: 'border-red-300 bg-red-50 text-red-900', mark: '오류' },
};

const ToastHost: React.FC<ToastHostProps> = ({ toasts, onDismiss }) => (
    // 항상 존재하는 영역이어야 새로 생긴 알림을 스크린 리더가 읽어줌
    <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
    >
        {toasts.map(toast => (
            <div
                key={toast.id}
                className={`pointer-events-auto flex items-start gap-2 rounded-lg border px-3 py-2 text-sm shadow-md ${KIND_STYLES[toast.kind].box}`}
            >
                <span className="mt-0.5 shrink-0 text-xs font-bold">{KIND_STYLES[toast.kind].mark}</span>
                <p className="flex-1">{toast.message}</p>
                <button
                    type="button"
                    onClick={() => onDismiss(toast.id)}
                    aria-label="알림 닫기"
                    className="shrink-0 rounded px-1 text-slate-500 hover:bg-black/5 hover:text-slate-900"
                >
                    ✕
                </button>
            </div>
        ))}
    </div>
);

export default ToastHost;
