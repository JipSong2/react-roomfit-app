// src/hooks/useItemActions.ts
// 주요 기능: 선택한 가구에 대한 동작(이동·회전·삭제·복제·잠금·순서 변경)을 '검사 -> 안내 또는 dispatch' 순서로 처리하는 훅
// 적용 개념: Custom Hooks, useMemo, 규칙 판정의 단일 출처(domain/commands)를 먼저 호출해 실패 이유를 안내 (프로젝트_설계서.md 원칙 P-4)
// 상호작용 연계: 속성 패널(PropertiesPanel)의 버튼·숫자 입력과 키보드 단축키(useKeyboardShortcuts)가 같은 동작을 공유하도록 한 곳에 모음.
//               reducer도 같은 명령으로 다시 검증하지만, 실패 이유를 사용자에게 보여주려면 dispatch 전에 먼저 확인해야 함.
//
// 모든 동작은 성공하면 true, 실패(안내 포함)하면 false를 돌려줌

import { useMemo } from 'react';
import {
    addItem,
    deleteItem,
    moveItem,
    reorderItem,
    rotateItem,
    toggleLock,
} from '../domain/commands';
import type { CommandResult, FailureCode, ReorderTarget } from '../domain/commands';
import { FREE_SPOT_MIN_STEP } from '../domain/constants';
import { getFootprint } from '../domain/footprint';
import { getFailureMessage } from '../domain/messages';
import { findFreeSpot } from '../domain/placement';
import { useEditor } from '../state/EditorContext';
import type { EditorAction } from '../state/editorReducer';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { createId } from '../util/id';

// 러그(겹침 허용 가구)를 복제하면 원본 바로 위에 겹쳐 놓이므로, 눈에 보이게 살짝 비켜서 놓음 (cm)
const RUG_DUPLICATE_OFFSET = 20;

export interface ItemActions {
    move: (id: string, x: number, y: number) => boolean; // 숫자 입력으로 위치 지정
    nudge: (id: string, dx: number, dy: number, notifyLocked: boolean) => boolean; // 키보드로 조금씩 이동 (규칙 위반은 조용히 무시)
    rotate: (id: string) => boolean;
    remove: (id: string) => boolean;
    duplicate: (id: string) => boolean;
    toggleLock: (id: string) => boolean;
    reorder: (id: string, to: ReorderTarget) => boolean;
}

export const useItemActions = (): ItemActions => {
    const { dispatch, doc } = useEditor();
    const { settings } = useSettings();
    const { showToast } = useToast();

    return useMemo<ItemActions>(() => {
        const notify = (code: FailureCode, count?: number) => showToast(getFailureMessage(code, count), 'error');

        // 명령이 성공할 때만 dispatch, 실패하면 이유를 안내
        const attempt = (result: CommandResult, action: EditorAction): boolean => {
            if (!result.ok) {
                notify(result.code, result.count);
                return false;
            }
            dispatch(action);
            return true;
        };

        return {
            move: (id, x, y) => attempt(moveItem(doc, id, x, y), { type: 'MOVE_ITEM', id, x, y }),

            nudge: (id, dx, dy, notifyLocked) => {
                const item = doc.items.find(candidate => candidate.id === id);
                if (!item) return false;

                const x = item.x + dx;
                const y = item.y + dy;
                const result = moveItem(doc, id, x, y);
                if (!result.ok) {
                    // 방향키를 꾹 누를 때 안내가 쏟아지지 않도록, 벽에 막힌 경우 등은 조용히 무시하고 '잠김'만 안내
                    if (result.code === 'locked' && notifyLocked) notify('locked');
                    return false;
                }
                dispatch({ type: 'MOVE_ITEM', id, x, y });
                return true;
            },

            rotate: id => attempt(rotateItem(doc, id), { type: 'ROTATE_ITEM', id }),

            remove: id => attempt(deleteItem(doc, id), { type: 'DELETE_ITEM', id }),

            toggleLock: id => attempt(toggleLock(doc, id), { type: 'TOGGLE_LOCK', id }),

            reorder: (id, to) => attempt(reorderItem(doc, id, to), { type: 'REORDER_ITEM', id, to }),

            // 같은 종류·속성(잠금은 해제)의 새 가구를 원본 근처에서 가장 가까운 빈 자리에 놓음 (FR-PLC-09)
            duplicate: id => {
                const item = doc.items.find(candidate => candidate.id === id);
                if (!item) {
                    notify('not-found');
                    return false;
                }

                const footprint = getFootprint(item);
                const shift = item.allowOverlap ? RUG_DUPLICATE_OFFSET : 0;
                const spot = findFreeSpot(
                    { width: footprint.width, depth: footprint.depth },
                    item.allowOverlap,
                    { room: doc.room, items: doc.items },
                    { x: footprint.x + footprint.width / 2 + shift, y: footprint.y + footprint.depth / 2 + shift },
                    Math.max(settings.gridSize, FREE_SPOT_MIN_STEP)
                );
                if (!spot) {
                    notify('no-space');
                    return false;
                }

                const copy = { ...item, id: createId(), x: spot.x, y: spot.y, locked: false };
                return attempt(addItem(doc, copy), { type: 'ADD_ITEM', item: copy });
            },
        };
    }, [doc, dispatch, settings.gridSize, showToast]);
};
