// src/domain/roomFile.test.ts
// 방 JSON 파일의 내보내기→불러오기 왕복, 잘못된 파일 거부(형식·버전), 불러온 방의 새 ID 부여가 맞는지 검사
import { describe, it, expect } from 'vitest';
import { parseRoomFile, prepareImportedRoom, serializeRoom } from './roomFile';
import { makeDocument, makeItem, makeObstacle, makeOpening, makeRoom } from './testFactories';

const doc = makeDocument({
    id: 'r1',
    name: '내 방',
    budget: 1000000,
    room: makeRoom({
        obstacles: [makeObstacle({ id: 'o1', x: 300, y: 200, width: 100, depth: 100 })],
        openings: [makeOpening({ id: 'd1', wall: 'bottom', offset: 50, width: 90 })],
    }),
    items: [makeItem({ id: 'a', x: 0, y: 0 }), makeItem({ id: 'b', x: 200, y: 100 })],
});

describe('serializeRoom / parseRoomFile', () => {
    it('내보낸 파일을 다시 읽으면 같은 문서다 (왕복)', () => {
        expect(parseRoomFile(serializeRoom(doc))).toEqual({ ok: true, value: doc });
    });

    it('들여쓰기가 있는 읽기 쉬운 JSON이다', () => {
        expect(serializeRoom(doc)).toContain('\n  "app": "roomfit"');
    });

    it('JSON이 아닌 텍스트는 형식 오류로 알려 준다', () => {
        const result = parseRoomFile('이건 JSON이 아니에요');
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.errors[0]).toContain('JSON 형식');
    });

    it('JSON이지만 RoomFit 파일이 아니면 거부한다', () => {
        expect(parseRoomFile('{}').ok).toBe(false);
        expect(parseRoomFile('[1,2,3]').ok).toBe(false);
        expect(parseRoomFile('"문자열"').ok).toBe(false);
    });

    it('지원하지 않는 버전이면 그 사실을 알려 준다', () => {
        const result = parseRoomFile(JSON.stringify({ ...doc, schemaVersion: 2 }));
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.errors[0]).toContain('지원하지 않는 파일 버전');
    });

    it('값이 잘못된 파일은 어떤 항목이 문제인지 알려 준다', () => {
        const broken = { ...doc, items: [{ ...doc.items[0], price: -5 }] };
        const result = parseRoomFile(JSON.stringify(broken));
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.errors[0]).toContain('가구 1번');
    });
});

describe('prepareImportedRoom', () => {
    const now = '2026-12-14T10:00:00.000Z';

    it('새 ID와 현재 시각을 부여하고, 방 내용은 그대로 둔다', () => {
        const imported = prepareImportedRoom(doc, 'new-id', now);

        expect(imported).toMatchObject({ id: 'new-id', createdAt: now, updatedAt: now, name: '내 방', budget: 1000000 });
        expect(imported.room).toEqual(doc.room);
        expect(imported.items).toEqual(doc.items);
    });

    it('원본 문서를 수정하지 않는다', () => {
        prepareImportedRoom(doc, 'new-id', now);
        expect(doc.id).toBe('r1');
    });
});
