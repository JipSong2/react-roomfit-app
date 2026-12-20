// src/storage/localStorageRepository.ts
// 주요 기능: localStorage(와 같은 모양의 저장소)에 방·라이브러리·설정을 저장하고 읽는 구현
// 적용 개념: 의존성 주입(저장소를 인자로 받음 -> 테스트에서 가짜 저장소로 바꿀 수 있음), JSON 직렬화, 오류 분류
// 상호작용 연계: storage/index.ts가 브라우저의 localStorage를 넘겨 실제 저장소를 만들고,
//               저장소를 쓸 수 없으면 memoryRepository.ts가 같은 방식으로 메모리에 저장함.
//
// [저장 키 - 프로젝트_설계서.md 6.3]
//   roomfit:v1:room:<id>  방 문서 하나 (방마다 키 하나 -> 저장 1회 = 쓰기 1회, 중간에 끊겨도 다른 방은 안전)
//   roomfit:v1:library    사용자 지정 가구와 즐겨찾기
//   roomfit:v1:settings   격자·자석 등 설정
// 방 목록은 별도 인덱스 없이 room: 접두사 키를 훑어서 만듦. 읽을 수 없는 방(손상)은 목록에서 빼고, 개수를 세거나 지울 수 있음(countBrokenRooms·deleteBrokenRooms)

import type { RoomDocument } from '../types/domain';
import { parseLibrary, parseRoomDocument, parseSettings } from '../domain/schema';
import type { Repositories, SaveResult, StorageLike } from './repository';

export const ROOM_KEY_PREFIX = 'roomfit:v1:room:';
export const LIBRARY_KEY = 'roomfit:v1:library';
export const SETTINGS_KEY = 'roomfit:v1:settings';

// 저장된 문자열을 JSON으로 읽음. 없거나, 읽기에 실패하거나, JSON이 깨졌으면 null (예외를 던지지 않음)
const readJson = (storage: StorageLike, key: string): unknown => {
    try {
        const text = storage.getItem(key);
        return text === null ? null : JSON.parse(text);
    } catch {
        return null;
    }
};

// 저장 중 발생한 오류를 이유별로 분류 (브라우저마다 오류 이름이 달라서 여러 이름을 확인)
const toSaveFailure = (error: unknown): SaveResult => {
    const name = typeof error === 'object' && error !== null ? (error as { name?: unknown }).name : undefined;

    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
        return { ok: false, reason: 'quota' };
    }
    if (name === 'SecurityError') {
        return { ok: false, reason: 'unavailable' };
    }
    return { ok: false, reason: 'unknown' };
};

const writeJson = (storage: StorageLike, key: string, value: unknown): SaveResult => {
    try {
        storage.setItem(key, JSON.stringify(value));
        return { ok: true };
    } catch (error) {
        return toSaveFailure(error);
    }
};

// 방 키 하나를 읽어서 정상인 문서를 돌려줌. 손상(JSON 깨짐, 검증 실패, 키와 문서 안의 id가 다름)이면 null
// ※ 키와 id가 다른 문서는 목록에 보이면 '열기'가 실패하므로 목록에서도 뺌 (loadRoom과 같은 기준)
const readRoomAtKey = (storage: StorageLike, key: string): RoomDocument | null => {
    const parsed = parseRoomDocument(readJson(storage, key));
    return parsed.ok && key === ROOM_KEY_PREFIX + parsed.value.id ? parsed.value : null;
};

// 방 키 전체 (훑는 도중 저장소가 바뀌어도 안전하도록 먼저 모아 둠)
const collectRoomKeys = (storage: StorageLike): string[] => {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (key !== null && key.startsWith(ROOM_KEY_PREFIX)) keys.push(key);
    }
    return keys;
};

// 사용 예시: const repositories = createStorageRepositories(window.localStorage);
export const createStorageRepositories = (storage: StorageLike): Repositories => ({
    rooms: {
        async listRooms() {
            const rooms = collectRoomKeys(storage)
                .map(key => readRoomAtKey(storage, key))
                .filter((room): room is RoomDocument => room !== null);

            // 수정 시각이 최근인 순서, 같으면 이름 순
            return rooms.sort(
                (a, b) =>
                    Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.name.localeCompare(b.name, 'ko')
            );
        },

        async loadRoom(id) {
            const parsed = parseRoomDocument(readJson(storage, ROOM_KEY_PREFIX + id));
            // 키와 문서 안의 id가 다르면 손상된 것으로 보고 열지 않음
            return parsed.ok && parsed.value.id === id ? parsed.value : null;
        },

        async saveRoom(doc) {
            return writeJson(storage, ROOM_KEY_PREFIX + doc.id, doc);
        },

        async deleteRoom(id) {
            storage.removeItem(ROOM_KEY_PREFIX + id);
        },

        async countBrokenRooms() {
            return collectRoomKeys(storage).filter(key => readRoomAtKey(storage, key) === null).length;
        },

        async deleteBrokenRooms() {
            const brokenKeys = collectRoomKeys(storage).filter(key => readRoomAtKey(storage, key) === null);
            brokenKeys.forEach(key => storage.removeItem(key));
            return brokenKeys.length;
        },
    },

    library: {
        async load() {
            return parseLibrary(readJson(storage, LIBRARY_KEY));
        },
        async save(library) {
            return writeJson(storage, LIBRARY_KEY, library);
        },
    },

    settings: {
        async load() {
            return parseSettings(readJson(storage, SETTINGS_KEY));
        },
        async save(settings) {
            return writeJson(storage, SETTINGS_KEY, settings);
        },
    },
});
