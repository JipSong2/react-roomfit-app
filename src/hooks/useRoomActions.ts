// src/hooks/useRoomActions.ts
// 주요 기능: 방 설정 변경(방 크기, 배치 불가 구역, 문·창문)을 '검사 -> 안내 또는 dispatch' 순서로 처리하는 훅
// 적용 개념: Custom Hooks, useMemo, 규칙 판정의 단일 출처(domain/commands)를 먼저 호출해 실패 이유를 안내 (원칙 P-4)
// 상호작용 연계: RoomSettingsPanel의 폼과 버튼이 사용(useItemActions의 방 설정 버전). 모든 동작은 성공하면 true, 실패(안내 포함)하면 false.
//               'invalid-room'은 "방 설정 값이 올바르지 않아요"처럼 두루뭉술하므로, 같은 규칙(findRoomSpecIssues)으로 구체적인 이유를 찾아 안내함.

import { useMemo } from 'react';
import {
    addObstacle,
    addOpening,
    deleteObstacle,
    deleteOpening,
    resizeRoom,
    updateObstacle,
    updateOpening,
} from '../domain/commands';
import type { CommandResult, FailureCode } from '../domain/commands';
import { getFailureMessage } from '../domain/messages';
import { findRoomSpecIssues } from '../domain/room';
import type { Obstacle, Opening, RoomSpec } from '../types/domain';
import { useEditor } from '../state/EditorContext';
import type { EditorAction } from '../state/editorReducer';
import { useToast } from '../context/ToastContext';

export interface RoomActions {
    resize: (width: number, depth: number) => boolean;
    addObstacle: (obstacle: Obstacle) => boolean;
    updateObstacle: (id: string, patch: Partial<Omit<Obstacle, 'id'>>) => boolean;
    deleteObstacle: (id: string) => boolean;
    addOpening: (opening: Opening) => boolean;
    updateOpening: (id: string, patch: Partial<Omit<Opening, 'id'>>) => boolean;
    deleteOpening: (id: string) => boolean;
}

export const useRoomActions = (): RoomActions => {
    const { dispatch, doc } = useEditor();
    const { showToast } = useToast();

    return useMemo<RoomActions>(() => {
        // nextRoom: 변경이 적용된 가정의 방 (invalid-room일 때 구체적인 이유를 찾는 데 사용), targetId: 바꾼 구역·개구부
        const attempt = (
            result: CommandResult,
            action: EditorAction,
            nextRoom?: RoomSpec,
            targetId?: string
        ): boolean => {
            if (result.ok) {
                dispatch(action);
                return true;
            }

            let message = getFailureMessage(result.code as FailureCode, result.count);
            if (result.code === 'invalid-room' && nextRoom && targetId) {
                const issue = findRoomSpecIssues(nextRoom).find(candidate => candidate.ids.includes(targetId));
                if (issue) message = issue.message;
            }
            showToast(message, 'error');
            return false;
        };

        const { room } = doc;

        return {
            resize: (width, depth) => attempt(resizeRoom(doc, width, depth), { type: 'RESIZE_ROOM', width, depth }),

            addObstacle: obstacle =>
                attempt(
                    addObstacle(doc, obstacle),
                    { type: 'ADD_OBSTACLE', obstacle },
                    { ...room, obstacles: [...room.obstacles, obstacle] },
                    obstacle.id
                ),
            updateObstacle: (id, patch) =>
                attempt(
                    updateObstacle(doc, id, patch),
                    { type: 'UPDATE_OBSTACLE', id, patch },
                    { ...room, obstacles: room.obstacles.map(o => (o.id === id ? { ...o, ...patch, id } : o)) },
                    id
                ),
            deleteObstacle: id => attempt(deleteObstacle(doc, id), { type: 'DELETE_OBSTACLE', id }),

            addOpening: opening =>
                attempt(
                    addOpening(doc, opening),
                    { type: 'ADD_OPENING', opening },
                    { ...room, openings: [...room.openings, opening] },
                    opening.id
                ),
            updateOpening: (id, patch) =>
                attempt(
                    updateOpening(doc, id, patch),
                    { type: 'UPDATE_OPENING', id, patch },
                    { ...room, openings: room.openings.map(o => (o.id === id ? { ...o, ...patch, id } : o)) },
                    id
                ),
            deleteOpening: id => attempt(deleteOpening(doc, id), { type: 'DELETE_OPENING', id }),
        };
    }, [doc, dispatch, showToast]);
};
