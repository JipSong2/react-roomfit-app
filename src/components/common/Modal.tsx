// src/components/common/Modal.tsx
// 주요 기능: 화면 위에 뜨는 대화상자 (제목, 본문, 하단 버튼 영역)
// 적용 개념: React Portal(createPortal), useEffect(키 입력·스크롤 잠금), 접근성(role="dialog", aria-modal, 포커스 가두기)
// 상호작용 연계: ConfirmModal(확인 대화상자), 이름 변경 창 등이 이 컴포넌트 위에 만들어짐. (FR-UI-04)
//
// 동작: ESC 키와 바깥 배경 클릭으로 닫힘(onClose). 바깥 배경에서 '누르고 → 떼야'만 닫힘: 대화상자 안(입력칸 글자 선택 등)에서 누른 채 바깥으로
//       끌고 나가 떼도 닫히지 않음 / 열려 있는 동안 뒤 화면 스크롤 잠금 /
//       열리면 initialFocusRef(없으면 첫 입력·버튼)에 포커스 / 닫히면 열기 전 요소로 포커스 복원

import { useEffect, useId, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface ModalProps {
    isOpen: boolean;
    title: string;
    onClose: () => void;
    children: ReactNode;
    footer?: ReactNode; // 하단 버튼 영역
    initialFocusRef?: RefObject<HTMLElement | null>; // 열릴 때 포커스를 줄 요소
    closeOnBackdrop?: boolean; // 바깥 배경을 눌러 닫을지 (기본 true)
}

const Modal: React.FC<ModalProps> = ({
    isOpen,
    title,
    onClose,
    children,
    footer,
    initialFocusRef,
    closeOnBackdrop = true,
}) => {
    const dialogRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    // 마우스를 '누른' 곳이 바깥 배경이었는지 (click은 누른 곳과 뗀 곳의 공통 조상에서 발생해서, 안에서 누르고 밖에서 떼도 배경 클릭으로 보이기 때문)
    const pressedOnBackdrop = useRef(false);

    // ※ 아래의 자동 focus() effect보다 먼저 호출해야 '열기 전에 포커스가 있던 요소'를 기억할 수 있음
    useFocusTrap(isOpen, dialogRef);

    // 열릴 때 포커스 이동
    useEffect(() => {
        if (!isOpen) return;

        const target =
            initialFocusRef?.current ??
            dialogRef.current?.querySelector<HTMLElement>('input, button:not([disabled]), textarea, select') ??
            dialogRef.current;
        target?.focus();
    }, [isOpen, initialFocusRef]);

    // ESC로 닫기
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    // 열려 있는 동안 뒤 화면이 스크롤되지 않게 함
    useEffect(() => {
        if (!isOpen) return;

        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previous;
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onPointerDown={event => {
                pressedOnBackdrop.current = event.target === event.currentTarget;
            }}
            onClick={event => {
                // 바깥 배경에서 누르고 바깥 배경에서 뗐을 때만 닫음
                const shouldClose = closeOnBackdrop && pressedOnBackdrop.current && event.target === event.currentTarget;
                pressedOnBackdrop.current = false;
                if (shouldClose) onClose();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl outline-none"
            >
                <h2 id={titleId} className="text-lg font-bold text-slate-900">
                    {title}
                </h2>
                <div className="mt-3 text-sm text-slate-600">{children}</div>
                {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
            </div>
        </div>,
        document.body
    );
};

export default Modal;
