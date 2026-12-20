// src/components/common/ConfirmModal.tsx
// 주요 기능: "정말 삭제할까요?" 같은 확인 대화상자 (취소 / 확인 버튼)
// 적용 개념: Modal 재사용, useRef(취소 버튼에 먼저 포커스)
// 상호작용 연계: 방 삭제, 사용자 지정 가구 삭제 등 되돌리기 어려운 동작 전에 사용. (FR-UI-04)
//
// 안전을 위해 열릴 때 '취소' 버튼에 포커스가 가고, ESC나 바깥 클릭은 취소로 처리됨

import { useRef } from 'react';
import type { ReactNode } from 'react';
import Button from './Button';
import Modal from './Modal';

interface ConfirmModalProps {
    isOpen: boolean;
    title: string;
    message: ReactNode;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean; // true면 확인 버튼이 빨간색(삭제 등 위험한 동작)
    onConfirm: () => void;
    onCancel: () => void;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
    isOpen,
    title,
    message,
    confirmLabel = '확인',
    cancelLabel = '취소',
    danger = false,
    onConfirm,
    onCancel,
}) => {
    const cancelRef = useRef<HTMLButtonElement>(null);

    return (
        <Modal
            isOpen={isOpen}
            title={title}
            onClose={onCancel}
            initialFocusRef={cancelRef}
            footer={
                <>
                    <button
                        ref={cancelRef}
                        type="button"
                        onClick={onCancel}
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-brand-500 hover:text-brand-700"
                    >
                        {cancelLabel}
                    </button>
                    <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
                        {confirmLabel}
                    </Button>
                </>
            }
        >
            {message}
        </Modal>
    );
};

export default ConfirmModal;
