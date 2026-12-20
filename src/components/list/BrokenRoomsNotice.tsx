// src/components/list/BrokenRoomsNotice.tsx
// 주요 기능: 저장된 방 중 읽을 수 없는(손상된) 데이터가 있을 때 방 목록 위에 보여주는 안내 - 몇 개를 건너뛰었는지 알리고, 확인 후 지울 수 있게 함 (FR-UI-03)
// 적용 개념: 조건부 렌더링(0개면 아무것도 그리지 않음), ConfirmModal 재사용, 접근성(role="status")
// 상호작용 연계: RoomListPage가 storage의 countBrokenRooms 결과를 넘겨 그림. 지우기는 부모가 deleteBrokenRooms로 처리하고 목록을 다시 불러옴.
//               손상된 데이터는 앱 전체를 멈추지 않고 목록에서만 빠지며(NFR-03), 이 안내로 사용자가 사실을 알고 정리할 수 있음.

import { useState } from 'react';
import Button from '../common/Button';
import ConfirmModal from '../common/ConfirmModal';

interface BrokenRoomsNoticeProps {
    count: number; // 읽을 수 없는 방 데이터의 개수
    onClear: () => void; // 확인 대화상자에서 '지우기'를 눌렀을 때
}

const BrokenRoomsNotice: React.FC<BrokenRoomsNoticeProps> = ({ count, onClear }) => {
    const [isConfirming, setIsConfirming] = useState(false);

    if (count <= 0) return null;

    return (
        <>
            <div
                role="status"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
            >
                <p>
                    읽을 수 없는 방 데이터가 <strong>{count}개</strong> 있어서 목록에서 뺐어요. 데이터가 손상됐을 수 있어요.
                </p>
                <Button size="sm" variant="danger-outline" onClick={() => setIsConfirming(true)}>
                    손상된 데이터 지우기
                </Button>
            </div>

            <ConfirmModal
                isOpen={isConfirming}
                title="손상된 데이터를 지울까요?"
                message={<>읽을 수 없는 방 데이터 {count}개를 지워요. 이 데이터는 복구할 수 없지만, 정상적인 방은 그대로 남아요.</>}
                confirmLabel="지우기"
                danger
                onConfirm={() => {
                    setIsConfirming(false);
                    onClear();
                }}
                onCancel={() => setIsConfirming(false)}
            />
        </>
    );
};

export default BrokenRoomsNotice;
