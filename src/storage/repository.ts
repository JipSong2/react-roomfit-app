// src/storage/repository.ts
// 주요 기능: 저장소 인터페이스 정의 (방 / 사용자 라이브러리 / 설정) + 저장 결과 타입
// 적용 개념: 인터페이스로 구현을 숨기기(Repository 패턴), 비동기(Promise) 시그니처
// 상호작용 연계: 화면(방 목록, 방 만들기, 에디터)은 이 인터페이스만 알고, 실제 저장 방식(localStorage, 메모리, 나중에 IndexedDB)은 모름.
//               구현은 localStorageRepository.ts / memoryRepository.ts, 어떤 구현을 쓸지는 storage/index.ts가 정함.
//
// 읽기는 항상 domain/schema.ts의 검증을 거친 값만 돌려줌 (손상된 데이터는 '없음'으로 취급하고 앱이 멈추지 않게 함)

import type { Library, RoomDocument, Settings } from '../types/domain';

// 저장 결과: 실패 이유를 구분해서 화면이 알맞은 안내를 하게 함
//   quota: 저장 공간이 가득 참 / unavailable: 브라우저가 저장을 막음(시크릿 모드 등) / unknown: 그 밖의 오류
export type SaveResult = { ok: true } | { ok: false; reason: 'quota' | 'unavailable' | 'unknown' };

export interface RoomRepository {
    // 저장된 방 전체 (검증을 통과한 것만, 수정 시각이 최근인 순서). 손상된 문서는 건너뜀
    listRooms(): Promise<RoomDocument[]>;
    // 방 하나 불러오기. 없거나 손상되었으면 null
    loadRoom(id: string): Promise<RoomDocument | null>;
    saveRoom(doc: RoomDocument): Promise<SaveResult>;
    deleteRoom(id: string): Promise<void>;
    // 읽을 수 없는(손상된) 방 데이터의 개수. 방 목록은 이런 데이터를 건너뛰므로, 건너뛴 사실을 사용자에게 알리기 위해 셈 (FR-UI-03)
    // 손상 = 형식·값·배치 규칙 검증 실패, JSON이 깨짐, 저장 키와 문서 안의 id가 다름
    countBrokenRooms(): Promise<number>;
    // 읽을 수 없는 방 데이터를 지우고 지운 개수를 돌려줌 (정상인 방은 건드리지 않음)
    deleteBrokenRooms(): Promise<number>;
}

export interface LibraryRepository {
    load(): Promise<Library>; // 없거나 손상되었으면 빈 라이브러리
    save(library: Library): Promise<SaveResult>;
}

export interface SettingsRepository {
    load(): Promise<Settings>; // 없거나 손상되었으면 기본 설정
    save(settings: Settings): Promise<SaveResult>;
}

export interface Repositories {
    rooms: RoomRepository;
    library: LibraryRepository;
    settings: SettingsRepository;
}

// localStorage와 같은 모양의 저장소 (브라우저의 Storage, 또는 메모리 구현, 테스트용 가짜 구현이 모두 이 모양)
export interface StorageLike {
    readonly length: number;
    key(index: number): string | null;
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}
