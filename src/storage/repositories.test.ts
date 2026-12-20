// src/storage/repositories.test.ts
// 저장소 구현(localStorage 방식, 메모리 방식)이 같은 약속을 지키는지, 손상·저장 실패 상황도 안전하게 처리하는지 검사
import { describe, it, expect } from 'vitest';
import { createStorageRepositories, LIBRARY_KEY, ROOM_KEY_PREFIX, SETTINGS_KEY } from './localStorageRepository';
import { createMemoryRepositories, MemoryStorage } from './memoryRepository';
import type { Repositories } from './repository';
import { DEFAULT_SETTINGS, createEmptyLibrary } from '../domain/schema';
import { makeDocument, makeItem } from '../domain/testFactories';
import type { Library } from '../types/domain';

// 저장 실패를 흉내 내는 저장소: failWith를 지정하면 setItem이 그 오류를 던짐
class FlakyStorage extends MemoryStorage {
    failWith: Error | null = null;

    setItem(key: string, value: string): void {
        if (this.failWith) throw this.failWith;
        super.setItem(key, value);
    }
}

const withName = (name: string): Error => {
    const error = new Error('저장 실패');
    error.name = name;
    return error;
};

// ─────────────────────────────────────────────
// 두 구현이 모두 지켜야 하는 약속
// ─────────────────────────────────────────────
describe.each<[string, () => Repositories]>([
    ['localStorage 방식', () => createStorageRepositories(new MemoryStorage())],
    ['메모리 방식', () => createMemoryRepositories()],
])('저장소 공통 약속 - %s', (_label, create) => {
    it('처음에는 방이 없고, 라이브러리와 설정은 기본값이다', async () => {
        const repos = create();

        expect(await repos.rooms.listRooms()).toEqual([]);
        expect(await repos.library.load()).toEqual(createEmptyLibrary());
        expect(await repos.settings.load()).toEqual(DEFAULT_SETTINGS);
    });

    it('방을 저장하고 같은 내용으로 불러온다', async () => {
        const repos = create();
        const doc = makeDocument({ id: 'r1', name: '내 방', items: [makeItem({ id: 'a', x: 10, y: 20 })] });

        expect(await repos.rooms.saveRoom(doc)).toEqual({ ok: true });
        expect(await repos.rooms.loadRoom('r1')).toEqual(doc);
    });

    it('없는 방을 불러오면 null이다', async () => {
        expect(await create().rooms.loadRoom('없는-id')).toBeNull();
    });

    it('같은 id로 다시 저장하면 덮어쓴다', async () => {
        const repos = create();
        await repos.rooms.saveRoom(makeDocument({ id: 'r1', name: '처음' }));
        await repos.rooms.saveRoom(makeDocument({ id: 'r1', name: '바꾼 이름' }));

        const rooms = await repos.rooms.listRooms();
        expect(rooms).toHaveLength(1);
        expect(rooms[0].name).toBe('바꾼 이름');
    });

    it('목록은 수정 시각이 최근인 방이 먼저 나온다', async () => {
        const repos = create();
        await repos.rooms.saveRoom(makeDocument({ id: 'old', name: '오래됨', updatedAt: '2026-12-01T00:00:00.000Z' }));
        await repos.rooms.saveRoom(makeDocument({ id: 'new', name: '최근', updatedAt: '2026-12-09T00:00:00.000Z' }));
        await repos.rooms.saveRoom(makeDocument({ id: 'mid', name: '중간', updatedAt: '2026-12-05T00:00:00.000Z' }));

        expect((await repos.rooms.listRooms()).map(room => room.id)).toEqual(['new', 'mid', 'old']);
    });

    it('방을 삭제하면 목록과 불러오기에서 사라지고, 없는 방을 삭제해도 오류가 없다', async () => {
        const repos = create();
        await repos.rooms.saveRoom(makeDocument({ id: 'r1' }));
        await repos.rooms.deleteRoom('r1');

        expect(await repos.rooms.listRooms()).toEqual([]);
        expect(await repos.rooms.loadRoom('r1')).toBeNull();
        await expect(repos.rooms.deleteRoom('r1')).resolves.toBeUndefined();
    });

    it('손상된 방이 없으면 손상된 방 수는 0이고, 지워도 정상인 방은 남는다', async () => {
        const repos = create();
        await repos.rooms.saveRoom(makeDocument({ id: 'r1' }));

        expect(await repos.rooms.countBrokenRooms()).toBe(0);
        expect(await repos.rooms.deleteBrokenRooms()).toBe(0);
        expect(await repos.rooms.listRooms()).toHaveLength(1);
    });

    it('불러온 방을 고쳐도 저장소의 내용은 바뀌지 않는다', async () => {
        const repos = create();
        await repos.rooms.saveRoom(makeDocument({ id: 'r1', name: '원본' }));

        const loaded = await repos.rooms.loadRoom('r1');
        if (loaded) loaded.name = '마음대로 바꿈';

        expect((await repos.rooms.loadRoom('r1'))?.name).toBe('원본');
    });

    it('라이브러리를 저장하고 다시 읽는다', async () => {
        const repos = create();
        const library: Library = {
            schemaVersion: 1,
            customTypes: [
                {
                    id: 'c1',
                    name: '벙커침대',
                    category: 'custom',
                    width: 100,
                    depth: 210,
                    price: 350000,
                    color: '#A5B4FC',
                    allowOverlap: false,
                    isPreset: false,
                },
            ],
            favoriteTypeIds: ['bed-single'],
        };

        expect(await repos.library.save(library)).toEqual({ ok: true });
        expect(await repos.library.load()).toEqual(library);
    });

    it('설정을 저장하고 다시 읽는다', async () => {
        const repos = create();
        const settings = { ...DEFAULT_SETTINGS, gridEnabled: false, gridSize: 50 as const };

        expect(await repos.settings.save(settings)).toEqual({ ok: true });
        expect(await repos.settings.load()).toEqual(settings);
    });
});

// ─────────────────────────────────────────────
// localStorage 방식의 세부 동작
// ─────────────────────────────────────────────
describe('localStorage 방식 - 저장 키와 손상된 데이터 처리', () => {
    it('방은 roomfit:v1:room:<id> 키 하나에 저장된다', async () => {
        const storage = new MemoryStorage();
        await createStorageRepositories(storage).rooms.saveRoom(makeDocument({ id: 'r1' }));

        expect(storage.getItem('roomfit:v1:room:r1')).not.toBeNull();
        expect(storage.length).toBe(1);
    });

    it('목록은 다른 키, 깨진 JSON, 검증에 실패한 문서를 건너뛴다', async () => {
        const storage = new MemoryStorage();
        const repos = createStorageRepositories(storage);
        await repos.rooms.saveRoom(makeDocument({ id: 'good', name: '정상' }));

        storage.setItem('다른-앱-키', '{"a":1}');
        storage.setItem(`${ROOM_KEY_PREFIX}broken`, '{깨진 JSON');
        storage.setItem(`${ROOM_KEY_PREFIX}invalid`, JSON.stringify({ app: 'roomfit', schemaVersion: 1 }));
        storage.setItem(`${ROOM_KEY_PREFIX}other-app`, JSON.stringify({ app: 'other' }));

        const rooms = await repos.rooms.listRooms();
        expect(rooms.map(room => room.id)).toEqual(['good']);
    });

    it('손상된 방을 직접 열면 오류 없이 null이다', async () => {
        const storage = new MemoryStorage();
        storage.setItem(`${ROOM_KEY_PREFIX}broken`, '{깨진 JSON');

        expect(await createStorageRepositories(storage).rooms.loadRoom('broken')).toBeNull();
    });

    it('키의 id와 문서 안의 id가 다르면 열지 않는다', async () => {
        const storage = new MemoryStorage();
        storage.setItem(`${ROOM_KEY_PREFIX}r1`, JSON.stringify(makeDocument({ id: 'r2' })));

        expect(await createStorageRepositories(storage).rooms.loadRoom('r1')).toBeNull();
    });

    it('손상된 라이브러리·설정은 기본값으로 읽는다', async () => {
        const storage = new MemoryStorage();
        storage.setItem(LIBRARY_KEY, '깨짐');
        storage.setItem(SETTINGS_KEY, '{"gridSize": 7');
        const repos = createStorageRepositories(storage);

        expect(await repos.library.load()).toEqual(createEmptyLibrary());
        expect(await repos.settings.load()).toEqual(DEFAULT_SETTINGS);
    });
});

describe('localStorage 방식 - 손상된 방 알리기와 정리 (FR-UI-03)', () => {
    const setup = async () => {
        const storage = new MemoryStorage();
        const repos = createStorageRepositories(storage);
        await repos.rooms.saveRoom(makeDocument({ id: 'good', name: '정상' }));
        storage.setItem(`${ROOM_KEY_PREFIX}broken`, '{깨진 JSON');
        storage.setItem(`${ROOM_KEY_PREFIX}invalid`, JSON.stringify({ app: 'roomfit', schemaVersion: 1 }));
        storage.setItem('다른-앱-키', '{"a":1}');
        return { storage, repos };
    };

    it('읽을 수 없는 방(깨진 JSON, 검증 실패)의 개수를 센다. 다른 앱의 키는 세지 않는다', async () => {
        const { repos } = await setup();
        expect(await repos.rooms.countBrokenRooms()).toBe(2);
    });

    it('키와 문서 안의 id가 다른 방은 목록에서 빠지고 손상으로 센다', async () => {
        const { storage, repos } = await setup();
        storage.setItem(`${ROOM_KEY_PREFIX}r1`, JSON.stringify(makeDocument({ id: 'r2', name: '이름만 다른 id' })));

        expect((await repos.rooms.listRooms()).map(room => room.id)).toEqual(['good']);
        expect(await repos.rooms.countBrokenRooms()).toBe(3);
    });

    it('손상된 방만 지우고(지운 개수를 알려 줌), 정상인 방과 다른 키는 그대로 남는다', async () => {
        const { storage, repos } = await setup();

        expect(await repos.rooms.deleteBrokenRooms()).toBe(2);
        expect(await repos.rooms.countBrokenRooms()).toBe(0);
        expect((await repos.rooms.listRooms()).map(room => room.id)).toEqual(['good']);
        expect(storage.getItem('다른-앱-키')).not.toBeNull();
    });
});

describe('localStorage 방식 - 저장 실패 분류', () => {
    const setup = () => {
        const storage = new FlakyStorage();
        return { storage, repos: createStorageRepositories(storage) };
    };

    it('저장 공간이 가득 차면 quota (브라우저별 오류 이름 모두)', async () => {
        for (const name of ['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED']) {
            const { storage, repos } = setup();
            storage.failWith = withName(name);

            expect(await repos.rooms.saveRoom(makeDocument())).toEqual({ ok: false, reason: 'quota' });
        }
    });

    it('브라우저가 저장을 막으면 unavailable', async () => {
        const { storage, repos } = setup();
        storage.failWith = withName('SecurityError');

        expect(await repos.rooms.saveRoom(makeDocument())).toEqual({ ok: false, reason: 'unavailable' });
    });

    it('그 밖의 오류는 unknown', async () => {
        const { storage, repos } = setup();
        storage.failWith = new Error('알 수 없는 오류');

        expect(await repos.rooms.saveRoom(makeDocument())).toEqual({ ok: false, reason: 'unknown' });
    });

    it('라이브러리·설정 저장 실패도 같은 방식으로 알려 준다', async () => {
        const { storage, repos } = setup();
        storage.failWith = withName('QuotaExceededError');

        expect(await repos.library.save(createEmptyLibrary())).toEqual({ ok: false, reason: 'quota' });
        expect(await repos.settings.save(DEFAULT_SETTINGS)).toEqual({ ok: false, reason: 'quota' });
    });

    it('저장에 실패해도 이전에 저장된 데이터는 그대로 남는다', async () => {
        const { storage, repos } = setup();
        await repos.rooms.saveRoom(makeDocument({ id: 'r1', name: '이전' }));

        storage.failWith = withName('QuotaExceededError');
        await repos.rooms.saveRoom(makeDocument({ id: 'r1', name: '새 이름' }));
        storage.failWith = null;

        expect((await repos.rooms.loadRoom('r1'))?.name).toBe('이전');
    });
});
