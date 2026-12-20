// src/state/selectors.ts
// 주요 기능: 에디터 상태에서 필요한 값을 꺼내는 작은 함수들 (현재 문서, 선택한 가구, 저장용 문서 만들기, 되돌리기 가능 여부)
// 적용 개념: 선택자(selector) 패턴 - 상태 구조를 한 곳에서만 알고 있도록 접근 함수를 둠, 파생 값 계산
// 상호작용 연계: 화면 컴포넌트와 자동 저장 훅(useAutosave)이 사용. 견적·점유율 같은 파생 값은 7단계에서 이곳에 추가함.

import type { EditorDoc, PlacedItem, RoomDocument } from '../types/domain';
import { canRedo, canUndo } from '../domain/history';
import type { EditorState } from './editorReducer';

// 지금 화면에 보이는 문서 (방 설정 + 가구)
export const getDoc = (state: EditorState): EditorDoc => state.history.present;

// 선택한 가구. 가구가 선택되어 있지 않으면 null
export const getSelectedItem = (state: EditorState): PlacedItem | null => {
    const { selection } = state;
    if (selection === null || selection.kind !== 'item') return null;
    return getDoc(state).items.find(item => item.id === selection.id) ?? null;
};

export const getCanUndo = (state: EditorState): boolean => canUndo(state.history);
export const getCanRedo = (state: EditorState): boolean => canRedo(state.history);

// 저장소에 쓸 방 문서를 만듦. 현재 시각은 호출하는 쪽에서 넘김 (reducer가 아니라 저장하는 시점에 정함)
export const buildDocument = (state: EditorState, nowIso: string): RoomDocument => {
    const { room, items } = getDoc(state);
    return {
        app: 'roomfit',
        schemaVersion: 1,
        id: state.meta.id,
        name: state.meta.name,
        createdAt: state.meta.createdAt,
        updatedAt: nowIso,
        room,
        items,
        budget: state.budget,
    };
};
