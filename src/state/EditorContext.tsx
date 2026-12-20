// src/state/EditorContext.tsx
// 주요 기능: 에디터 상태를 하위 컴포넌트 어디서든 쓸 수 있게 해주는 Context (state, dispatch, 현재 문서)
// 적용 개념: useReducer + Context, useMemo(값을 매번 새로 만들지 않기), 지연 초기화(useReducer의 세 번째 인자)
// 상호작용 연계: EditorPage가 방을 불러온 뒤 initialDocument를 넘겨 이 Provider로 에디터 화면 전체를 감쌈.
//               하위의 카탈로그, 캔버스, 패널은 useEditor()로 상태를 읽고 dispatch로 변경을 요청함.
//               다른 방을 열 때는 부모가 key를 바꿔서 Provider를 새로 만듦(상태 초기화).

import { createContext, useContext, useMemo, useReducer } from 'react';
import type { Dispatch, ReactNode } from 'react';
import type { EditorDoc, RoomDocument } from '../types/domain';
import { createInitialState, editorReducer } from './editorReducer';
import type { EditorAction, EditorState } from './editorReducer';
import { getDoc } from './selectors';

interface EditorContextValue {
    state: EditorState;
    dispatch: Dispatch<EditorAction>;
    doc: EditorDoc; // = getDoc(state), 자주 쓰므로 편의상 함께 제공
}

const EditorContext = createContext<EditorContextValue | undefined>(undefined);

interface EditorProviderProps {
    initialDocument: RoomDocument;
    children: ReactNode;
}

export const EditorProvider = ({ initialDocument, children }: EditorProviderProps) => {
    const [state, dispatch] = useReducer(editorReducer, initialDocument, createInitialState);

    const value = useMemo(() => ({ state, dispatch, doc: getDoc(state) }), [state]);

    return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
};

export const useEditor = (): EditorContextValue => {
    const context = useContext(EditorContext);
    if (!context) {
        throw new Error('useEditor는 EditorProvider 안에서만 사용할 수 있어요.');
    }
    return context;
};
