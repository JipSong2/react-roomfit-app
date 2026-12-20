// src/pages/EditorPage.tsx (에디터 `/editor/:roomId`)
// 주요 기능: 주소의 roomId로 저장된 방을 불러와서 에디터 화면을 보여줌. 방이 없거나 손상되었으면 안내 (FR-UI-01)
// 적용 개념: useParams, useEffect(비동기 불러오기와 취소 처리), 로딩·없음·준비 세 가지 상태, key로 상태 초기화
// 상호작용 연계: storage의 repositories.rooms.loadRoom으로 읽고(검증을 통과한 방만), 성공하면 EditorProvider로 감싸서 EditorScreen을 렌더링.
//               다른 방으로 바뀌면 key가 달라져서 에디터 상태가 새로 시작됨.

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { RoomDocument } from '../types/domain';
import { EditorProvider } from '../state/EditorContext';
import { repositories } from '../storage';
import { buttonClass } from '../components/common/Button';
import EditorScreen from '../components/editor/EditorScreen';

type LoadState = { kind: 'loading' } | { kind: 'missing' } | { kind: 'ready'; document: RoomDocument };

const EditorPage: React.FC = () => {
    const { roomId } = useParams<{ roomId: string }>();
    const [loadState, setLoadState] = useState<LoadState>({ kind: 'loading' });

    useEffect(() => {
        let cancelled = false;
        setLoadState({ kind: 'loading' });

        if (!roomId) {
            setLoadState({ kind: 'missing' });
            return;
        }

        repositories.rooms
            .loadRoom(roomId)
            .then(document => {
                if (!cancelled) setLoadState(document ? { kind: 'ready', document } : { kind: 'missing' });
            })
            .catch(() => {
                if (!cancelled) setLoadState({ kind: 'missing' });
            });

        return () => {
            cancelled = true;
        };
    }, [roomId]);

    if (loadState.kind === 'loading') {
        return (
            <p role="status" className="py-24 text-center text-slate-500">
                방을 불러오는 중이에요…
            </p>
        );
    }

    if (loadState.kind === 'missing') {
        return (
            <div className="mx-auto max-w-md px-4 py-24 text-center">
                <h1 className="text-xl font-bold text-slate-900">방을 찾을 수 없어요</h1>
                <p className="mt-2 text-sm text-slate-500">삭제되었거나 주소가 올바르지 않아요.</p>
                <Link to="/" className={buttonClass('primary', 'md', 'mt-6')}>
                    내 방 목록으로
                </Link>
            </div>
        );
    }

    return (
        <EditorProvider key={loadState.document.id} initialDocument={loadState.document}>
            <EditorScreen />
        </EditorProvider>
    );
};

export default EditorPage;
