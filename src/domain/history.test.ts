// src/domain/history.test.ts
// 되돌리기 기록(과거-현재-미래) 자료구조가 의도대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import { createHistory, commit, undo, redo, canUndo, canRedo } from './history';

describe('history', () => {
    it('처음에는 과거·미래가 비어 있고 되돌릴 곳이 없다', () => {
        const h = createHistory(1);

        expect(h).toEqual({ past: [], present: 1, future: [] });
        expect(canUndo(h)).toBe(false);
        expect(canRedo(h)).toBe(false);
    });

    it('commit은 현재를 과거에 쌓고 새 상태가 현재가 된다', () => {
        const h = commit(commit(createHistory(1), 2), 3);

        expect(h).toEqual({ past: [1, 2], present: 3, future: [] });
        expect(canUndo(h)).toBe(true);
    });

    it('undo와 redo로 오갈 수 있다', () => {
        const h3 = commit(commit(createHistory(1), 2), 3);
        const h2 = undo(h3);
        const h1 = undo(h2);

        expect(h2).toEqual({ past: [1], present: 2, future: [3] });
        expect(h1).toEqual({ past: [], present: 1, future: [2, 3] });
        expect(canRedo(h1)).toBe(true);

        expect(redo(h1)).toEqual(h2);
        expect(redo(redo(h1))).toEqual(h3);
    });

    it('되돌린 뒤 새로 변경하면 다시 실행 기록이 지워진다', () => {
        const back = undo(commit(commit(createHistory(1), 2), 3)); // present 2, future [3]
        const branched = commit(back, 99);

        expect(branched).toEqual({ past: [1, 2], present: 99, future: [] });
        expect(canRedo(branched)).toBe(false);
    });

    it('시작 상태에서 undo, 끝에서 redo는 아무 일도 하지 않는다 (같은 객체)', () => {
        const start = createHistory(1);
        expect(undo(start)).toBe(start);

        const end = commit(start, 2);
        expect(redo(end)).toBe(end);
    });

    it('같은 상태(같은 참조)를 commit하면 기록하지 않는다', () => {
        const doc = { name: '방' };
        const h = createHistory(doc);

        expect(commit(h, doc)).toBe(h);
    });

    it('기록 한도를 넘으면 가장 오래된 것부터 버린다', () => {
        let h = createHistory(0);
        for (let n = 1; n <= 5; n++) h = commit(h, n, 3);

        expect(h.present).toBe(5);
        expect(h.past).toEqual([2, 3, 4]); // 0, 1은 버려짐
    });

    it('기본 한도는 100단계다', () => {
        let h = createHistory(0);
        for (let n = 1; n <= 150; n++) h = commit(h, n);

        expect(h.past).toHaveLength(100);
        expect(h.past[0]).toBe(50);
    });

    it('원본 history를 수정하지 않는다', () => {
        const h = createHistory(1);
        const snapshot = JSON.parse(JSON.stringify(h));
        commit(h, 2);
        undo(commit(h, 2));

        expect(h).toEqual(snapshot);
    });
});
