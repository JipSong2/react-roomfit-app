// src/hooks/useAutosave.ts
// 주요 기능: 에디터의 변경 사항을 마지막 변경 0.5초 뒤에 자동으로 저장하고, 저장 상태(저장 중·저장됨·실패)를 알려 주는 훅 (FR-SAV-01)
// 적용 개념: Custom Hooks, useEffect(디바운스 타이머와 정리), useRef(최신 상태·진행 중 여부), 비동기 저장
// 상호작용 연계: EditorScreen이 호출해서 도구 모음에 저장 상태를 보여줌. 저장은 storage의 repositories.rooms.saveRoom을 사용.
//
// 언제 저장하나?
//   - state.revision(저장할 변경이 생길 때마다 +1)이 마지막 저장 때와 다르면, 마지막 변경 0.5초 뒤에 저장 (연달아 바꾸면 계속 미룸)
//   - 화면을 떠나거나(컴포넌트 사라짐), 탭을 숨기거나 닫을 때는 기다리지 않고 바로 저장
//   - 저장하는 동안 새 변경이 생기면, 끝난 뒤 최신 상태를 한 번 더 저장 / 저장에 실패하면 다음 변경 때 다시 시도
// 처음 불러온 직후(revision 0)에는 저장하지 않음 -> 수정 시각이 쓸데없이 바뀌지 않음

import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTOSAVE_DELAY_MS } from '../domain/constants';
import { buildDocument } from '../state/selectors';
import type { EditorState } from '../state/editorReducer';
import { repositories } from '../storage';

export type SaveStatus =
    | { kind: 'idle' } // 아직 저장한 적 없음
    | { kind: 'saving' }
    | { kind: 'saved'; at: string } // 저장 완료 시각(ISO)
    | { kind: 'error'; reason: 'quota' | 'unavailable' | 'unknown' };

export interface UseAutosaveResult {
    status: SaveStatus;
    saveNow: () => Promise<void>; // 기다리지 않고 지금 저장 (화면 이동 직전 등)
}

export const useAutosave = (state: EditorState): UseAutosaveResult => {
    const [status, setStatus] = useState<SaveStatus>({ kind: 'idle' });

    const stateRef = useRef(state); // 가장 최근에 그려진 상태
    const savedRevision = useRef(state.revision); // 저장이 끝난 revision
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isSaving = useRef(false);
    const saveAgain = useRef(false);

    // ※ 아래 effect들보다 먼저 선언해서, 항상 최신 상태를 기억한 뒤에 저장 예약이 일어나게 함
    useEffect(() => {
        stateRef.current = state;
    });

    const saveNow = useCallback(async (): Promise<void> => {
        if (timer.current !== null) {
            clearTimeout(timer.current);
            timer.current = null;
        }

        // 이미 저장 중이면, 끝난 뒤 최신 상태를 한 번 더 저장하도록 표시만 해 둠
        if (isSaving.current) {
            saveAgain.current = true;
            return;
        }

        isSaving.current = true;
        try {
            do {
                saveAgain.current = false;

                const current = stateRef.current;
                if (current.revision === savedRevision.current) break; // 저장할 변경이 없음

                setStatus({ kind: 'saving' });
                const now = new Date().toISOString();
                const result = await repositories.rooms.saveRoom(buildDocument(current, now));

                if (result.ok) {
                    savedRevision.current = current.revision;
                    setStatus({ kind: 'saved', at: now });
                } else {
                    setStatus({ kind: 'error', reason: result.reason });
                    break; // 실패하면 반복하지 않음 (다음 변경 때 다시 시도)
                }
            } while (saveAgain.current);
        } finally {
            isSaving.current = false;
        }
    }, []);

    // 변경이 생기면 0.5초 뒤 저장 예약 (그 사이 또 바뀌면 예약을 다시 걸어서 미룸)
    useEffect(() => {
        if (state.revision === savedRevision.current) return;

        timer.current = setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS);
        return () => {
            if (timer.current !== null) {
                clearTimeout(timer.current);
                timer.current = null;
            }
        };
    }, [state.revision, saveNow]);

    // 화면을 떠날 때(컴포넌트가 사라질 때) 대기 중인 저장을 즉시 실행
    useEffect(
        () => () => {
            void saveNow();
        },
        [saveNow]
    );

    // 탭을 숨기거나 닫을 때도 즉시 저장
    useEffect(() => {
        const handleHide = () => void saveNow();
        const handleVisibility = () => {
            if (document.visibilityState === 'hidden') void saveNow();
        };

        window.addEventListener('pagehide', handleHide);
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            window.removeEventListener('pagehide', handleHide);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [saveNow]);

    return { status, saveNow };
};
