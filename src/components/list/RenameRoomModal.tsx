// src/components/list/RenameRoomModal.tsx
// 주요 기능: 방 이름을 바꾸는 대화상자 (입력 검증, Enter로 저장)
// 적용 개념: 제어 컴포넌트, form 제출, Modal 재사용, key로 상태 초기화
// 상호작용 연계: RoomListPage가 '이름 변경'을 누른 방(target)을 넘겨서 띄움.
//               부모가 key={target.id}를 주어, 다른 방을 열 때마다 입력값이 그 방의 이름으로 새로 시작함.

import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { RoomDocument } from '../../types/domain';
import { ROOM_NAME_MAX } from '../../domain/constants';
import { validateRoomName } from '../../util/roomInput';
import Button from '../common/Button';
import Modal from '../common/Modal';
import TextField from '../common/TextField';

interface RenameRoomModalProps {
    target: RoomDocument | null; // null이면 닫혀 있음
    onSubmit: (name: string) => void; // 검증을 통과한 이름 (앞뒤 공백 제거됨)
    onClose: () => void;
}

const RenameRoomModal: React.FC<RenameRoomModalProps> = ({ target, onSubmit, onClose }) => {
    const [name, setName] = useState(target?.name ?? '');
    const inputRef = useRef<HTMLInputElement>(null);
    const formId = useId();

    const error = validateRoomName(name);

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (error) return;
        onSubmit(name.trim());
    };

    return (
        <Modal
            isOpen={target !== null}
            title="방 이름 변경"
            onClose={onClose}
            initialFocusRef={inputRef}
            footer={
                <>
                    <Button onClick={onClose}>취소</Button>
                    <Button type="submit" form={formId} variant="primary" disabled={error !== null}>
                        저장
                    </Button>
                </>
            }
        >
            <form id={formId} onSubmit={handleSubmit}>
                <TextField
                    label="방 이름"
                    value={name}
                    onChange={setName}
                    maxLength={ROOM_NAME_MAX}
                    // 비워 두었을 때는 오류 대신 안내만 보여주고, 저장 버튼을 비활성화함
                    error={name.length > 0 ? error : null}
                    hint={`1~${ROOM_NAME_MAX}자로 입력해 주세요.`}
                    inputRef={inputRef}
                />
            </form>
        </Modal>
    );
};

export default RenameRoomModal;
