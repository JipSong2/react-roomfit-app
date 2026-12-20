// src/state/editorReducer.test.ts
// 에디터 reducer가 액션별로 상태를 올바르게 바꾸고, 실패·무변화 때 같은 상태를 돌려주는지 검사
import { describe, it, expect } from 'vitest';
import { createInitialState, editorReducer } from './editorReducer';
import type { EditorAction, EditorState } from './editorReducer';
import { buildDocument, getCanRedo, getCanUndo, getDoc, getSelectedItem } from './selectors';
import { BUDGET_MAX } from '../domain/constants';
import { makeDocument, makeItem, makeObstacle, makeOpening, makeRoom } from '../domain/testFactories';

// 가구 a(0,0), b(200,100)가 있는 400×300 방, 예산 500,000원
const makeState = (): EditorState =>
    createInitialState(
        makeDocument({
            id: 'r1',
            name: '내 방',
            items: [makeItem({ id: 'a', x: 0, y: 0 }), makeItem({ id: 'b', x: 200, y: 100 })],
            budget: 500000,
        })
    );

const run = (state: EditorState, ...actions: EditorAction[]): EditorState =>
    actions.reduce(editorReducer, state);

const ids = (state: EditorState): string[] => getDoc(state).items.map(item => item.id);

describe('createInitialState / 선택자', () => {
    it('문서로 처음 상태를 만든다 (기록 없음, revision 0, 선택 없음, 배치 모드)', () => {
        const state = makeState();

        expect(state.meta).toEqual({ id: 'r1', name: '내 방', createdAt: '2026-12-09T00:00:00.000Z' });
        expect(state.history.past).toEqual([]);
        expect(state.history.future).toEqual([]);
        expect(ids(state)).toEqual(['a', 'b']);
        expect(state).toMatchObject({ budget: 500000, selection: null, mode: 'place', revision: 0 });
    });

    it('buildDocument로 저장용 문서를 만들면 불러온 문서와 같다 (시각만 새로 정함)', () => {
        const original = makeDocument({ id: 'r1', name: '내 방', items: [makeItem({ id: 'a' })], budget: 100 });
        const rebuilt = buildDocument(createInitialState(original), '2026-12-10T09:00:00.000Z');

        expect(rebuilt).toEqual({ ...original, updatedAt: '2026-12-10T09:00:00.000Z' });
    });

    it('getSelectedItem은 선택한 가구를 돌려주고, 가구가 아닌 선택이나 선택 없음이면 null', () => {
        const state = makeState();
        expect(getSelectedItem(state)).toBeNull();

        const selected = run(state, { type: 'SELECT', selection: { kind: 'item', id: 'a' } });
        expect(getSelectedItem(selected)?.id).toBe('a');
    });

    it('되돌리기·다시 실행 가능 여부를 알려 준다', () => {
        const state = makeState();
        expect(getCanUndo(state)).toBe(false);
        expect(getCanRedo(state)).toBe(false);

        const moved = run(state, { type: 'MOVE_ITEM', id: 'a', x: 50, y: 0 });
        expect(getCanUndo(moved)).toBe(true);

        const undone = run(moved, { type: 'UNDO' });
        expect(getCanRedo(undone)).toBe(true);
    });
});

describe('가구 액션', () => {
    it('ADD_ITEM: 가구를 추가하고 선택하며, 기록·revision이 늘어난다', () => {
        const state = run(makeState(), { type: 'ADD_ITEM', item: makeItem({ id: 'c', x: 0, y: 200 }) });

        expect(ids(state)).toEqual(['a', 'b', 'c']);
        expect(state.selection).toEqual({ kind: 'item', id: 'c' });
        expect(state.revision).toBe(1);
        expect(state.history.past).toHaveLength(1);
    });

    it('규칙을 어기는 액션은 같은 상태를 돌려준다 (겹침, 방 밖, 잠금, 없는 가구)', () => {
        const locked = run(makeState(), { type: 'TOGGLE_LOCK', id: 'a' });

        expect(editorReducer(locked, { type: 'ADD_ITEM', item: makeItem({ id: 'c', x: 50, y: 20 }) })).toBe(locked);
        expect(editorReducer(locked, { type: 'MOVE_ITEM', id: 'b', x: 380, y: 0 })).toBe(locked);
        expect(editorReducer(locked, { type: 'MOVE_ITEM', id: 'a', x: 10, y: 10 })).toBe(locked);
        expect(editorReducer(locked, { type: 'ROTATE_ITEM', id: 'a' })).toBe(locked);
        expect(editorReducer(locked, { type: 'DELETE_ITEM', id: 'a' })).toBe(locked);
        expect(editorReducer(locked, { type: 'MOVE_ITEM', id: 'zzz', x: 10, y: 10 })).toBe(locked);
    });

    it('MOVE_ITEM: 옮기고, 같은 위치면 같은 상태', () => {
        const state = makeState();
        const moved = run(state, { type: 'MOVE_ITEM', id: 'a', x: 50, y: 20 });

        expect(getDoc(moved).items[0]).toMatchObject({ id: 'a', x: 50, y: 20 });
        expect(moved.revision).toBe(1);
        expect(editorReducer(state, { type: 'MOVE_ITEM', id: 'a', x: 0, y: 0 })).toBe(state);
    });

    it('ROTATE_ITEM: 90도 회전한다', () => {
        const state = run(makeState(), { type: 'ROTATE_ITEM', id: 'b' });
        expect(getDoc(state).items[1].rotation).toBe(90);
    });

    it('DELETE_ITEM: 삭제하고, 선택해 둔 가구가 지워지면 선택도 해제된다', () => {
        const selected = run(makeState(), { type: 'SELECT', selection: { kind: 'item', id: 'a' } });
        const deleted = run(selected, { type: 'DELETE_ITEM', id: 'a' });

        expect(ids(deleted)).toEqual(['b']);
        expect(deleted.selection).toBeNull();
    });

    it('다른 가구를 삭제해도 선택은 유지된다', () => {
        const selected = run(makeState(), { type: 'SELECT', selection: { kind: 'item', id: 'a' } });
        const deleted = run(selected, { type: 'DELETE_ITEM', id: 'b' });

        expect(deleted.selection).toEqual({ kind: 'item', id: 'a' });
    });

    it('TOGGLE_LOCK, REORDER_ITEM', () => {
        const locked = run(makeState(), { type: 'TOGGLE_LOCK', id: 'a' });
        expect(getDoc(locked).items[0].locked).toBe(true);

        const reordered = run(makeState(), { type: 'REORDER_ITEM', id: 'a', to: 'front' });
        expect(ids(reordered)).toEqual(['b', 'a']);
    });
});

describe('방 설정 액션', () => {
    it('ADD_OBSTACLE: 구역을 추가하고 선택한다. 가구와 겹치면 거부한다', () => {
        const added = run(makeState(), {
            type: 'ADD_OBSTACLE',
            obstacle: makeObstacle({ id: 'o1', x: 300, y: 200, width: 100, depth: 100 }),
        });
        expect(getDoc(added).room.obstacles).toHaveLength(1);
        expect(added.selection).toEqual({ kind: 'obstacle', id: 'o1' });

        const state = makeState();
        expect(
            editorReducer(state, { type: 'ADD_OBSTACLE', obstacle: makeObstacle({ id: 'o2', x: 0, y: 0, width: 50, depth: 50 }) })
        ).toBe(state);
    });

    it('UPDATE_OBSTACLE, DELETE_OBSTACLE: 수정·삭제하고, 선택한 구역이 지워지면 선택 해제', () => {
        const withObstacle = run(makeState(), {
            type: 'ADD_OBSTACLE',
            obstacle: makeObstacle({ id: 'o1', x: 300, y: 200, width: 50, depth: 50 }),
        });
        const updated = run(withObstacle, { type: 'UPDATE_OBSTACLE', id: 'o1', patch: { width: 80 } });
        expect(getDoc(updated).room.obstacles[0].width).toBe(80);

        const deleted = run(updated, { type: 'DELETE_OBSTACLE', id: 'o1' });
        expect(getDoc(deleted).room.obstacles).toEqual([]);
        expect(deleted.selection).toBeNull();
    });

    it('ADD_OPENING, UPDATE_OPENING, DELETE_OPENING', () => {
        const added = run(makeState(), {
            type: 'ADD_OPENING',
            opening: makeOpening({ id: 'w1', kind: 'window', wall: 'top', offset: 100, width: 150 }),
        });
        expect(added.selection).toEqual({ kind: 'opening', id: 'w1' });

        const updated = run(added, { type: 'UPDATE_OPENING', id: 'w1', patch: { offset: 200 } });
        expect(getDoc(updated).room.openings[0].offset).toBe(200);

        const deleted = run(updated, { type: 'DELETE_OPENING', id: 'w1' });
        expect(getDoc(deleted).room.openings).toEqual([]);
        expect(deleted.selection).toBeNull();
    });

    it('RESIZE_ROOM: 키우면 적용, 가구가 잘리면 거부', () => {
        const grown = run(makeState(), { type: 'RESIZE_ROOM', width: 500, depth: 400 });
        expect(getDoc(grown).room).toMatchObject({ width: 500, depth: 400 });

        const state = makeState();
        expect(editorReducer(state, { type: 'RESIZE_ROOM', width: 250, depth: 300 })).toBe(state); // b의 오른쪽 끝 300
    });
});

describe('되돌리기 / 다시 실행', () => {
    it('UNDO로 이전 문서로 돌아가고 REDO로 다시 적용한다', () => {
        const moved = run(makeState(), { type: 'MOVE_ITEM', id: 'a', x: 50, y: 20 });
        const undone = run(moved, { type: 'UNDO' });

        expect(getDoc(undone).items[0]).toMatchObject({ x: 0, y: 0 });
        expect(undone.history.future).toHaveLength(1);

        const redone = run(undone, { type: 'REDO' });
        expect(getDoc(redone).items[0]).toMatchObject({ x: 50, y: 20 });
    });

    it('되돌리기·다시 실행도 저장해야 하므로 revision이 늘어난다', () => {
        const moved = run(makeState(), { type: 'MOVE_ITEM', id: 'a', x: 50, y: 20 });
        expect(moved.revision).toBe(1);
        expect(run(moved, { type: 'UNDO' }).revision).toBe(2);
        expect(run(moved, { type: 'UNDO' }, { type: 'REDO' }).revision).toBe(3);
    });

    it('더 이상 갈 곳이 없으면 같은 상태', () => {
        const state = makeState();
        expect(editorReducer(state, { type: 'UNDO' })).toBe(state);
        expect(editorReducer(state, { type: 'REDO' })).toBe(state);
    });

    it('추가한 가구를 되돌리면 그 가구의 선택도 해제된다', () => {
        const added = run(makeState(), { type: 'ADD_ITEM', item: makeItem({ id: 'c', x: 0, y: 200 }) });
        expect(added.selection).toEqual({ kind: 'item', id: 'c' });

        const undone = run(added, { type: 'UNDO' });
        expect(ids(undone)).toEqual(['a', 'b']);
        expect(undone.selection).toBeNull();
    });

    it('새로 변경하면 다시 실행 기록이 지워진다', () => {
        const state = run(
            makeState(),
            { type: 'MOVE_ITEM', id: 'a', x: 50, y: 20 },
            { type: 'UNDO' },
            { type: 'MOVE_ITEM', id: 'a', x: 10, y: 10 }
        );
        expect(getCanRedo(state)).toBe(false);
    });
});

describe('선택 · 모드 · 예산', () => {
    it('SELECT: 선택하고 해제한다. 같은 선택이거나 문서에 없는 대상이면 같은 상태', () => {
        const state = makeState();
        const selected = run(state, { type: 'SELECT', selection: { kind: 'item', id: 'a' } });

        expect(selected.selection).toEqual({ kind: 'item', id: 'a' });
        expect(editorReducer(selected, { type: 'SELECT', selection: { kind: 'item', id: 'a' } })).toBe(selected);
        expect(editorReducer(state, { type: 'SELECT', selection: { kind: 'item', id: 'zzz' } })).toBe(state);
        expect(editorReducer(state, { type: 'SELECT', selection: null })).toBe(state);
        expect(run(selected, { type: 'SELECT', selection: null }).selection).toBeNull();
    });

    it('선택과 모드 변경은 저장할 변경이 아니므로 revision이 그대로다', () => {
        const state = run(makeState(), { type: 'SELECT', selection: { kind: 'item', id: 'a' } }, { type: 'SET_MODE', mode: 'room' });
        expect(state.revision).toBe(0);
    });

    it('SET_MODE: 모드를 바꾸면 선택이 해제된다. 같은 모드면 같은 상태', () => {
        const selected = run(makeState(), { type: 'SELECT', selection: { kind: 'item', id: 'a' } });
        const room = run(selected, { type: 'SET_MODE', mode: 'room' });

        expect(room).toMatchObject({ mode: 'room', selection: null });
        expect(editorReducer(room, { type: 'SET_MODE', mode: 'room' })).toBe(room);
    });

    it('SET_BUDGET: 올바른 예산이면 저장 대상(revision +1)이지만 되돌리기 기록은 아니다', () => {
        const state = run(makeState(), { type: 'SET_BUDGET', budget: 1000000 });

        expect(state.budget).toBe(1000000);
        expect(state.revision).toBe(1);
        expect(state.history.past).toEqual([]);
        expect(run(state, { type: 'SET_BUDGET', budget: null }).budget).toBeNull();
        expect(run(state, { type: 'SET_BUDGET', budget: BUDGET_MAX }).budget).toBe(BUDGET_MAX);
    });

    it('SET_BUDGET: 같은 값, 음수, 소수, 상한 초과는 같은 상태', () => {
        const state = makeState();

        expect(editorReducer(state, { type: 'SET_BUDGET', budget: 500000 })).toBe(state);
        expect(editorReducer(state, { type: 'SET_BUDGET', budget: -1 })).toBe(state);
        expect(editorReducer(state, { type: 'SET_BUDGET', budget: 1.5 })).toBe(state);
        expect(editorReducer(state, { type: 'SET_BUDGET', budget: BUDGET_MAX + 1 })).toBe(state);
    });
});

describe('LOAD / 불변성', () => {
    it('LOAD: 다른 문서로 상태를 완전히 새로 만든다', () => {
        const dirty = run(makeState(), { type: 'MOVE_ITEM', id: 'a', x: 50, y: 20 });
        const loaded = run(dirty, { type: 'LOAD', document: makeDocument({ id: 'r2', name: '다른 방' }) });

        expect(loaded.meta.id).toBe('r2');
        expect(loaded.history.past).toEqual([]);
        expect(loaded.revision).toBe(0);
        expect(ids(loaded)).toEqual([]);
    });

    it('이전 상태 객체를 수정하지 않는다', () => {
        const state = makeState();
        const snapshot = JSON.stringify(state);

        run(
            state,
            { type: 'ADD_ITEM', item: makeItem({ id: 'c', x: 0, y: 200 }) },
            { type: 'MOVE_ITEM', id: 'a', x: 50, y: 20 },
            { type: 'RESIZE_ROOM', width: 500, depth: 400 },
            { type: 'UNDO' }
        );

        expect(JSON.stringify(state)).toBe(snapshot);
    });

    it('방 크기가 다른 문서를 불러와도 현재 방 구조를 따른다', () => {
        const state = createInitialState(makeDocument({ room: makeRoom({ width: 600, depth: 500 }) }));
        expect(getDoc(state).room).toMatchObject({ width: 600, depth: 500 });
    });
});
