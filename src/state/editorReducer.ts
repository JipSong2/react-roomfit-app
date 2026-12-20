// src/state/editorReducer.ts
// 주요 기능: 에디터의 상태(문서, 되돌리기 기록, 선택, 모드, 예산)와 그 상태를 바꾸는 규칙(reducer)
// 적용 개념: useReducer 패턴(순수 함수 (상태, 액션) -> 새 상태), 불변 갱신, 판별 유니온(액션 종류), 같은 참조 반환으로 '변화 없음' 표현
// 상호작용 연계: EditorContext가 useReducer로 사용. 규칙 판정은 domain/commands.ts의 같은 명령을 다시 호출해 최종 검증함.
//               화면/훅은 dispatch 전에 같은 명령을 먼저 호출해 실패 이유(안내 문구)를 얻음 (프로젝트_설계서.md 8.3절).
//
// [중요한 약속]
//   1) 명령이 실패하거나 바뀐 게 없으면 state를 '같은 참조'로 돌려줌 -> 화면이 불필요하게 다시 그려지지 않고, 기록·저장도 일어나지 않음
//   2) 문서(방 설정 + 가구)가 실제로 바뀔 때만 되돌리기 기록(history)에 남기고 revision을 +1 함 (revision이 바뀌면 자동 저장)
//   3) 선택·모드 변경은 기록에도 저장에도 영향이 없음 (revision 그대로). 예산 변경은 저장은 하지만 되돌리기 기록은 아님
//   4) reducer는 순수해야 하므로 ID와 현재 시각은 액션을 만드는 쪽이 정해서 넘김

import type { EditorDoc, Obstacle, Opening, PlacedItem, RoomDocument } from '../types/domain';
import { BUDGET_MAX } from '../domain/constants';
import {
    addItem,
    addObstacle,
    addOpening,
    deleteItem,
    deleteObstacle,
    deleteOpening,
    moveItem,
    reorderItem,
    resizeRoom,
    rotateItem,
    toggleLock,
    updateObstacle,
    updateOpening,
} from '../domain/commands';
import type { CommandResult, ReorderTarget } from '../domain/commands';
import { commit, createHistory, redo, undo } from '../domain/history';
import type { History } from '../domain/history';

export type Selection = { kind: 'item' | 'obstacle' | 'opening'; id: string } | null;
export type EditorMode = 'place' | 'room'; // place = 가구 배치, room = 방 설정

export interface EditorState {
    meta: { id: string; name: string; createdAt: string };
    history: History<EditorDoc>; // 되돌리기 대상 = 방 설정 + 가구
    budget: number | null; // 되돌리기 대상 아님
    selection: Selection;
    mode: EditorMode;
    revision: number; // 저장해야 할 변경(문서·예산)이 생길 때마다 +1 -> 자동 저장의 신호
}

export type EditorAction =
    | { type: 'LOAD'; document: RoomDocument }
    | { type: 'ADD_ITEM'; item: PlacedItem }
    | { type: 'MOVE_ITEM'; id: string; x: number; y: number }
    | { type: 'ROTATE_ITEM'; id: string }
    | { type: 'DELETE_ITEM'; id: string }
    | { type: 'TOGGLE_LOCK'; id: string }
    | { type: 'REORDER_ITEM'; id: string; to: ReorderTarget }
    | { type: 'ADD_OBSTACLE'; obstacle: Obstacle }
    | { type: 'UPDATE_OBSTACLE'; id: string; patch: Partial<Omit<Obstacle, 'id'>> }
    | { type: 'DELETE_OBSTACLE'; id: string }
    | { type: 'ADD_OPENING'; opening: Opening }
    | { type: 'UPDATE_OPENING'; id: string; patch: Partial<Omit<Opening, 'id'>> }
    | { type: 'DELETE_OPENING'; id: string }
    | { type: 'RESIZE_ROOM'; width: number; depth: number }
    | { type: 'UNDO' }
    | { type: 'REDO' }
    | { type: 'SELECT'; selection: Selection }
    | { type: 'SET_MODE'; mode: EditorMode }
    | { type: 'SET_BUDGET'; budget: number | null };

// 저장된 방 문서로 처음 상태를 만듦 (기록은 비어 있고, revision 0 = 아직 저장할 변경 없음)
export const createInitialState = (document: RoomDocument): EditorState => ({
    meta: { id: document.id, name: document.name, createdAt: document.createdAt },
    history: createHistory({ room: document.room, items: document.items }),
    budget: document.budget,
    selection: null,
    mode: 'place',
    revision: 0,
});

// 선택한 대상이 문서에 아직 있는지
const selectionExists = (doc: EditorDoc, selection: Selection): boolean => {
    if (selection === null) return false;
    switch (selection.kind) {
        case 'item':
            return doc.items.some(item => item.id === selection.id);
        case 'obstacle':
            return doc.room.obstacles.some(obstacle => obstacle.id === selection.id);
        case 'opening':
            return doc.room.openings.some(opening => opening.id === selection.id);
    }
};

// 문서가 바뀐 뒤에도 선택한 대상이 남아 있으면 유지, 사라졌으면 선택 해제
const keepValidSelection = (doc: EditorDoc, selection: Selection): Selection =>
    selectionExists(doc, selection) ? selection : null;

// 명령 결과를 상태에 반영: 실패하거나 문서가 그대로면 같은 상태, 바뀌었으면 기록에 남기고 revision +1
const applyResult = (state: EditorState, result: CommandResult, nextSelection?: Selection): EditorState => {
    if (!result.ok || result.doc === state.history.present) return state;

    return {
        ...state,
        history: commit(state.history, result.doc),
        selection: keepValidSelection(result.doc, nextSelection === undefined ? state.selection : nextSelection),
        revision: state.revision + 1,
    };
};

const isSameSelection = (a: Selection, b: Selection): boolean =>
    a === b || (a !== null && b !== null && a.kind === b.kind && a.id === b.id);

export const editorReducer = (state: EditorState, action: EditorAction): EditorState => {
    const doc = state.history.present;

    switch (action.type) {
        case 'LOAD':
            return createInitialState(action.document);

        // ── 가구 ──
        case 'ADD_ITEM':
            return applyResult(state, addItem(doc, action.item), { kind: 'item', id: action.item.id });
        case 'MOVE_ITEM':
            return applyResult(state, moveItem(doc, action.id, action.x, action.y));
        case 'ROTATE_ITEM':
            return applyResult(state, rotateItem(doc, action.id));
        case 'DELETE_ITEM':
            return applyResult(state, deleteItem(doc, action.id));
        case 'TOGGLE_LOCK':
            return applyResult(state, toggleLock(doc, action.id));
        case 'REORDER_ITEM':
            return applyResult(state, reorderItem(doc, action.id, action.to));

        // ── 방 설정 ──
        case 'ADD_OBSTACLE':
            return applyResult(state, addObstacle(doc, action.obstacle), { kind: 'obstacle', id: action.obstacle.id });
        case 'UPDATE_OBSTACLE':
            return applyResult(state, updateObstacle(doc, action.id, action.patch));
        case 'DELETE_OBSTACLE':
            return applyResult(state, deleteObstacle(doc, action.id));
        case 'ADD_OPENING':
            return applyResult(state, addOpening(doc, action.opening), { kind: 'opening', id: action.opening.id });
        case 'UPDATE_OPENING':
            return applyResult(state, updateOpening(doc, action.id, action.patch));
        case 'DELETE_OPENING':
            return applyResult(state, deleteOpening(doc, action.id));
        case 'RESIZE_ROOM':
            return applyResult(state, resizeRoom(doc, action.width, action.depth));

        // ── 되돌리기 / 다시 실행 ──
        case 'UNDO':
        case 'REDO': {
            const history = action.type === 'UNDO' ? undo(state.history) : redo(state.history);
            if (history === state.history) return state; // 이동할 곳이 없음
            return {
                ...state,
                history,
                selection: keepValidSelection(history.present, state.selection),
                revision: state.revision + 1,
            };
        }

        // ── 선택·모드·예산 ──
        case 'SELECT':
            if (isSameSelection(state.selection, action.selection)) return state;
            // 문서에 없는 대상은 선택할 수 없음
            if (action.selection !== null && !selectionExists(doc, action.selection)) return state;
            return { ...state, selection: action.selection };

        case 'SET_MODE':
            if (action.mode === state.mode) return state;
            return { ...state, mode: action.mode, selection: null };

        case 'SET_BUDGET': {
            const { budget } = action;
            const isValid = budget === null || (Number.isInteger(budget) && budget >= 0 && budget <= BUDGET_MAX);
            if (!isValid || budget === state.budget) return state;
            return { ...state, budget, revision: state.revision + 1 };
        }
    }
};
