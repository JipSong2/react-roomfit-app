// src/domain/commands.test.ts
// 가구·방 설정 변경 명령이 규칙대로 성공/실패하고, 원본을 수정하지 않는지 검사
import { describe, it, expect } from 'vitest';
import {
    addItem,
    moveItem,
    rotateItem,
    deleteItem,
    toggleLock,
    reorderItem,
    addObstacle,
    updateObstacle,
    deleteObstacle,
    addOpening,
    updateOpening,
    deleteOpening,
    resizeRoom,
} from './commands';
import type { CommandResult } from './commands';
import { MAX_ITEMS } from './constants';
import { makeEditorDoc, makeRoom, makeItem, makeObstacle, makeOpening } from './testFactories';
import type { EditorDoc } from '../types/domain';

// 성공 결과에서 문서를 꺼냄 (실패면 테스트가 바로 실패하도록)
const unwrap = (result: CommandResult): EditorDoc => {
    if (!result.ok) throw new Error(`성공해야 하는데 실패했어요: ${result.code}`);
    return result.doc;
};

const ids = (doc: EditorDoc): string[] => doc.items.map(item => item.id);

describe('addItem', () => {
    it('방 안의 빈 자리에 추가하면 맨 뒤(맨 위)에 들어간다', () => {
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 0, y: 0 })] });
        const next = unwrap(addItem(doc, makeItem({ id: 'b', x: 200, y: 100 })));

        expect(ids(next)).toEqual(['a', 'b']);
    });

    it('겹침 허용 가구(러그)는 맨 앞(맨 아래)에 들어간다', () => {
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 0, y: 0 })] });
        const next = unwrap(addItem(doc, makeItem({ id: 'rug', allowOverlap: true, x: 0, y: 0 })));

        expect(ids(next)).toEqual(['rug', 'a']);
    });

    it('방 밖, 막힌 영역, 다른 가구와 겹침은 각각의 이유로 거부한다', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ x: 300, y: 200, width: 100, depth: 100 })] });
        const doc = makeEditorDoc({ room, items: [makeItem({ id: 'a', x: 0, y: 0 })] });

        expect(addItem(doc, makeItem({ id: 'b', x: 350, y: 0 }))).toEqual({ ok: false, code: 'out-of-room' });
        expect(addItem(doc, makeItem({ id: 'b', x: 310, y: 220, width: 80 }))).toEqual({ ok: false, code: 'hits-blocked' });
        expect(addItem(doc, makeItem({ id: 'b', x: 50, y: 20 }))).toEqual({ ok: false, code: 'overlaps-item' });
    });

    it('가구가 200개면 더 추가할 수 없다', () => {
        const items = Array.from({ length: MAX_ITEMS }, (_, i) => makeItem({ id: `i${i}`, x: 0, y: 0 }));
        expect(addItem(makeEditorDoc({ items }), makeItem({ id: 'new', x: 300, y: 200 }))).toEqual({
            ok: false,
            code: 'item-limit',
        });
    });

    it('이미 있는 id이거나 정수가 아닌 위치면 invalid-value', () => {
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 0, y: 0 })] });

        expect(addItem(doc, makeItem({ id: 'a', x: 200, y: 100 }))).toEqual({ ok: false, code: 'invalid-value' });
        expect(addItem(doc, makeItem({ id: 'b', x: 200.5, y: 100 }))).toEqual({ ok: false, code: 'invalid-value' });
    });

    it('원본 문서를 수정하지 않는다', () => {
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a' })] });
        const snapshot = JSON.parse(JSON.stringify(doc));
        addItem(doc, makeItem({ id: 'b', x: 200, y: 100 }));

        expect(doc).toEqual(snapshot);
    });
});

describe('moveItem', () => {
    const doc = makeEditorDoc({
        items: [makeItem({ id: 'a', x: 0, y: 0 }), makeItem({ id: 'b', x: 200, y: 0 })],
    });

    it('유효한 위치로 옮기면 그 가구만 바뀌고 순서는 유지된다', () => {
        const next = unwrap(moveItem(doc, 'a', 50, 100));

        expect(next.items[0]).toMatchObject({ id: 'a', x: 50, y: 100 });
        expect(next.items[1]).toBe(doc.items[1]); // 다른 가구는 같은 객체
    });

    it('같은 위치로 옮기면 같은 문서를 돌려준다 (기록에 쌓이지 않도록)', () => {
        const result = moveItem(doc, 'a', 0, 0);
        expect(result.ok && result.doc === doc).toBe(true);
    });

    it('자기 자신이 차지하던 자리와 겹치는 이동은 허용한다', () => {
        expect(moveItem(doc, 'a', 10, 0).ok).toBe(true);
    });

    it('다른 가구와 겹치거나 방 밖이면 거부한다', () => {
        expect(moveItem(doc, 'a', 150, 0)).toEqual({ ok: false, code: 'overlaps-item' });
        expect(moveItem(doc, 'a', -10, 0)).toEqual({ ok: false, code: 'out-of-room' });
    });

    it('잠긴 가구, 없는 가구, 정수가 아닌 값은 거부한다', () => {
        const locked = makeEditorDoc({ items: [makeItem({ id: 'a', locked: true })] });

        expect(moveItem(locked, 'a', 10, 10)).toEqual({ ok: false, code: 'locked' });
        expect(moveItem(doc, 'zzz', 10, 10)).toEqual({ ok: false, code: 'not-found' });
        expect(moveItem(doc, 'a', 10.5, 10)).toEqual({ ok: false, code: 'invalid-value' });
        expect(moveItem(doc, 'a', Number.NaN, 10)).toEqual({ ok: false, code: 'invalid-value' });
    });
});

describe('rotateItem', () => {
    it('중심을 유지한 채 90도 회전한다', () => {
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 150, y: 100, width: 100, depth: 50 })] });
        const rotated = unwrap(rotateItem(doc, 'a')).items[0];

        expect(rotated).toMatchObject({ rotation: 90, x: 175, y: 75 }); // 점유 50×100
    });

    it('회전하면 벽 밖으로 나갈 때는 방 안으로 밀어 넣어 보정한다', () => {
        // 20×200 가구가 왼쪽 벽에 붙어 있음 -> 회전하면 x가 -90이 되므로 0으로 보정
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 0, y: 0, width: 20, depth: 200 })] });
        const rotated = unwrap(rotateItem(doc, 'a')).items[0];

        expect(rotated).toMatchObject({ rotation: 90, x: 0, y: 90 });
    });

    it('회전한 결과가 다른 가구와 겹치면 거부한다', () => {
        // A(150,100,100×50)를 돌리면 점유 (175,75,50,100) -> B(175,160)와 겹침
        const doc = makeEditorDoc({
            items: [
                makeItem({ id: 'a', x: 150, y: 100, width: 100, depth: 50 }),
                makeItem({ id: 'b', x: 175, y: 160, width: 50, depth: 50 }),
            ],
        });
        expect(rotateItem(doc, 'a')).toEqual({ ok: false, code: 'overlaps-item' });
    });

    it('잠긴 가구와 없는 가구는 거부한다', () => {
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a', locked: true })] });

        expect(rotateItem(doc, 'a')).toEqual({ ok: false, code: 'locked' });
        expect(rotateItem(doc, 'zzz')).toEqual({ ok: false, code: 'not-found' });
    });

    it('네 번 돌리면 원래대로 돌아온다', () => {
        let doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 150, y: 100, width: 100, depth: 50 })] });
        const start = doc.items[0];

        for (let i = 0; i < 4; i++) doc = unwrap(rotateItem(doc, 'a'));

        expect(doc.items[0]).toEqual(start);
    });
});

describe('deleteItem / toggleLock', () => {
    const doc = makeEditorDoc({ items: [makeItem({ id: 'a' }), makeItem({ id: 'b', x: 200, y: 100 })] });

    it('삭제하면 그 가구만 사라진다', () => {
        expect(ids(unwrap(deleteItem(doc, 'a')))).toEqual(['b']);
    });

    it('잠긴 가구는 삭제할 수 없고, 없는 가구는 not-found', () => {
        const locked = unwrap(toggleLock(doc, 'a'));

        expect(deleteItem(locked, 'a')).toEqual({ ok: false, code: 'locked' });
        expect(deleteItem(doc, 'zzz')).toEqual({ ok: false, code: 'not-found' });
    });

    it('잠금을 토글한다', () => {
        const locked = unwrap(toggleLock(doc, 'a'));
        expect(locked.items[0].locked).toBe(true);
        expect(unwrap(toggleLock(locked, 'a')).items[0].locked).toBe(false);
        expect(toggleLock(doc, 'zzz')).toEqual({ ok: false, code: 'not-found' });
    });
});

describe('reorderItem', () => {
    const doc = makeEditorDoc({
        items: ['a', 'b', 'c', 'd'].map((id, i) => makeItem({ id, x: i * 100, y: 0 })),
    });

    it('한 칸 앞으로 / 한 칸 뒤로', () => {
        expect(ids(unwrap(reorderItem(doc, 'b', 'forward')))).toEqual(['a', 'c', 'b', 'd']);
        expect(ids(unwrap(reorderItem(doc, 'c', 'backward')))).toEqual(['a', 'c', 'b', 'd']);
    });

    it('맨 앞(맨 위)으로 / 맨 뒤(맨 아래)로', () => {
        expect(ids(unwrap(reorderItem(doc, 'a', 'front')))).toEqual(['b', 'c', 'd', 'a']);
        expect(ids(unwrap(reorderItem(doc, 'd', 'back')))).toEqual(['d', 'a', 'b', 'c']);
    });

    it('이미 끝에 있으면 같은 문서를 돌려준다', () => {
        for (const [id, to] of [['d', 'forward'], ['d', 'front'], ['a', 'backward'], ['a', 'back']] as const) {
            const result = reorderItem(doc, id, to);
            expect(result.ok && result.doc === doc).toBe(true);
        }
    });

    it('없는 가구는 not-found', () => {
        expect(reorderItem(doc, 'zzz', 'front')).toEqual({ ok: false, code: 'not-found' });
    });
});

describe('배치 불가 구역 명령', () => {
    it('방 안에 구역을 추가한다', () => {
        const next = unwrap(addObstacle(makeEditorDoc(), makeObstacle({ id: 'o1', x: 0, y: 0, width: 50, depth: 50 })));
        expect(next.room.obstacles.map(o => o.id)).toEqual(['o1']);
    });

    it('방 밖이거나 너무 작은 구역은 invalid-room', () => {
        const doc = makeEditorDoc();

        expect(addObstacle(doc, makeObstacle({ id: 'o1', x: 350, y: 250, width: 100, depth: 100 }))).toEqual({
            ok: false,
            code: 'invalid-room',
        });
        expect(addObstacle(doc, makeObstacle({ id: 'o1', width: 9, depth: 50 }))).toEqual({ ok: false, code: 'invalid-room' });
    });

    it('이미 놓인 가구와 겹치게 되면 item-conflict와 겹친 가구 수를 알려준다', () => {
        const doc = makeEditorDoc({
            items: [makeItem({ id: 'a', x: 0, y: 0 }), makeItem({ id: 'b', x: 120, y: 0 })],
        });
        const result = addObstacle(doc, makeObstacle({ id: 'o1', x: 50, y: 0, width: 100, depth: 50 }));

        expect(result).toEqual({ ok: false, code: 'item-conflict', count: 2 });
    });

    it('같은 id의 구역은 추가할 수 없다', () => {
        const doc = unwrap(addObstacle(makeEditorDoc(), makeObstacle({ id: 'o1', x: 0, y: 0, width: 50, depth: 50 })));
        expect(addObstacle(doc, makeObstacle({ id: 'o1', x: 100, y: 100, width: 50, depth: 50 }))).toEqual({
            ok: false,
            code: 'invalid-value',
        });
    });

    it('구역을 수정한다 (patch로 바꿀 값만 전달)', () => {
        const doc = makeEditorDoc({ room: makeRoom({ obstacles: [makeObstacle({ id: 'o1', x: 0, y: 0, width: 50, depth: 50 })] }) });
        const next = unwrap(updateObstacle(doc, 'o1', { width: 80, label: '기둥' }));

        expect(next.room.obstacles[0]).toMatchObject({ id: 'o1', width: 80, depth: 50, label: '기둥' });
    });

    it('수정 결과가 규칙을 어기면 거부한다', () => {
        const doc = makeEditorDoc({
            room: makeRoom({ obstacles: [makeObstacle({ id: 'o1', x: 300, y: 200, width: 50, depth: 50 })] }),
            items: [makeItem({ id: 'a', x: 0, y: 0 })],
        });

        expect(updateObstacle(doc, 'o1', { width: 200 })).toEqual({ ok: false, code: 'invalid-room' }); // 방 밖
        expect(updateObstacle(doc, 'o1', { x: 50, y: 0, width: 100, depth: 50 })).toEqual({
            ok: false,
            code: 'item-conflict',
            count: 1,
        });
        expect(updateObstacle(doc, 'zzz', { width: 50 })).toEqual({ ok: false, code: 'not-found' });
    });

    it('구역을 삭제한다', () => {
        const doc = makeEditorDoc({ room: makeRoom({ obstacles: [makeObstacle({ id: 'o1' })] }) });

        expect(unwrap(deleteObstacle(doc, 'o1')).room.obstacles).toEqual([]);
        expect(deleteObstacle(doc, 'zzz')).toEqual({ ok: false, code: 'not-found' });
    });
});

describe('문·창문 명령', () => {
    it('창문을 추가한다 (가구가 앞에 있어도 상관없음)', () => {
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 0, y: 250 })] });
        const next = unwrap(addOpening(doc, makeOpening({ id: 'w1', kind: 'window', wall: 'bottom', offset: 0, width: 150 })));

        expect(next.room.openings).toHaveLength(1);
    });

    it('문이 열리는 자리에 가구가 있으면 item-conflict', () => {
        // 아래 벽 문: 열림 영역 (50,210,90,90)
        const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 60, y: 230, width: 50, depth: 50 })] });

        expect(addOpening(doc, makeOpening({ id: 'd1', wall: 'bottom', offset: 50, width: 90 }))).toEqual({
            ok: false,
            code: 'item-conflict',
            count: 1,
        });
    });

    it('너비 범위를 벗어나거나 같은 벽에서 겹치는 개구부는 invalid-room', () => {
        const base = unwrap(addOpening(makeEditorDoc(), makeOpening({ id: 'w1', kind: 'window', wall: 'top', offset: 100, width: 150 })));

        expect(addOpening(makeEditorDoc(), makeOpening({ id: 'd1', width: 59 }))).toEqual({ ok: false, code: 'invalid-room' });
        expect(addOpening(base, makeOpening({ id: 'w2', kind: 'window', wall: 'top', offset: 200, width: 100 }))).toEqual({
            ok: false,
            code: 'invalid-room',
        });
    });

    it('수정과 삭제', () => {
        const doc = makeEditorDoc({ room: makeRoom({ openings: [makeOpening({ id: 'd1', offset: 50, width: 90 })] }) });
        const moved = unwrap(updateOpening(doc, 'd1', { offset: 200 }));

        expect(moved.room.openings[0]).toMatchObject({ id: 'd1', offset: 200, width: 90 });
        expect(updateOpening(doc, 'zzz', { offset: 1 })).toEqual({ ok: false, code: 'not-found' });
        expect(unwrap(deleteOpening(doc, 'd1')).room.openings).toEqual([]);
        expect(deleteOpening(doc, 'zzz')).toEqual({ ok: false, code: 'not-found' });
    });
});

describe('resizeRoom', () => {
    const doc = makeEditorDoc({ items: [makeItem({ id: 'a', x: 100, y: 100, width: 100, depth: 50 })] });

    it('같은 크기면 같은 문서를 돌려준다', () => {
        const result = resizeRoom(doc, 400, 300);
        expect(result.ok && result.doc === doc).toBe(true);
    });

    it('키우면 방 크기만 바뀌고 나머지는 그대로다', () => {
        const next = unwrap(resizeRoom(doc, 500, 400));

        expect(next.room).toMatchObject({ width: 500, depth: 400 });
        expect(next.items).toBe(doc.items);
    });

    it('줄여서 가구가 잘리면 resize-conflict와 개수를 알려준다', () => {
        expect(resizeRoom(doc, 150, 300)).toEqual({ ok: false, code: 'resize-conflict', count: 1 });
    });

    it('허용 범위를 벗어난 크기는 invalid-value', () => {
        expect(resizeRoom(doc, 99, 300)).toEqual({ ok: false, code: 'invalid-value' });
        expect(resizeRoom(doc, 400, 2001)).toEqual({ ok: false, code: 'invalid-value' });
    });
});
