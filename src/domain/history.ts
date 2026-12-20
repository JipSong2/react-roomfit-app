// src/domain/history.ts
// 주요 기능: 되돌리기/다시 실행을 위한 기록 자료구조 (과거 - 현재 - 미래)
// 적용 개념: 불변 자료구조, 제네릭(<T>), 순수 함수
// 상호작용 연계: state/editorReducer.ts가 에디터 문서(EditorDoc)의 변경 기록을 관리할 때 사용. (FR-PLC-15)
//
// [규칙]
//   - 변경(commit)할 때마다 현재 상태를 past에 쌓고, future(다시 실행 기록)는 지움
//   - 기록은 최대 limit개(기본 100). 넘으면 가장 오래된 것부터 버림
//   - 같은 참조의 상태를 commit하면(실제로 바뀐 게 없으면) 기록하지 않음
//   - 더 이상 되돌릴/다시 실행할 곳이 없으면 아무 일도 일어나지 않음(같은 객체 반환)

import { HISTORY_LIMIT } from './constants';

export interface History<T> {
    past: T[]; // 오래된 순서 (마지막 요소가 바로 직전 상태)
    present: T;
    future: T[]; // 다시 실행할 상태들 (첫 요소가 바로 다음 상태)
}

export const createHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });

// 새 상태로 변경하고 기록을 남김
export const commit = <T>(history: History<T>, next: T, limit: number = HISTORY_LIMIT): History<T> => {
    if (next === history.present) return history;

    const past = [...history.past, history.present];
    return {
        past: past.length > limit ? past.slice(past.length - limit) : past,
        present: next,
        future: [],
    };
};

export const undo = <T>(history: History<T>): History<T> => {
    if (history.past.length === 0) return history;

    return {
        past: history.past.slice(0, -1),
        present: history.past[history.past.length - 1],
        future: [history.present, ...history.future],
    };
};

export const redo = <T>(history: History<T>): History<T> => {
    if (history.future.length === 0) return history;

    return {
        past: [...history.past, history.present],
        present: history.future[0],
        future: history.future.slice(1),
    };
};

export const canUndo = <T>(history: History<T>): boolean => history.past.length > 0;

export const canRedo = <T>(history: History<T>): boolean => history.future.length > 0;
