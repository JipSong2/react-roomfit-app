// src/storage/index.ts
// 주요 기능: 앱이 실제로 사용할 저장소를 고름 - 브라우저 localStorage가 되면 그것을, 안 되면 메모리 저장소를 사용
// 적용 개념: 기능 감지(feature detection), 모듈 수준 단일 인스턴스
// 상호작용 연계: 화면(방 목록, 방 만들기, 에디터)은 여기서 repositories를 가져와 사용.
//               isStoragePersistent가 false면 App이 '저장할 수 없어요' 안내를 한 번 보여줌.

import { createStorageRepositories } from './localStorageRepository';
import { createMemoryRepositories } from './memoryRepository';
import type { Repositories, StorageLike } from './repository';

// 실제로 쓰고 지워 보아서 localStorage를 쓸 수 있는지 확인 (접근만 해도 오류가 나는 환경이 있음)
const detectLocalStorage = (): StorageLike | null => {
    try {
        const storage = window.localStorage;
        const probeKey = 'roomfit:v1:__probe__';
        storage.setItem(probeKey, '1');
        storage.removeItem(probeKey);
        return storage;
    } catch {
        return null;
    }
};

const localStorageOrNull = typeof window === 'undefined' ? null : detectLocalStorage();

// 새로고침해도 데이터가 남는 저장소를 쓰고 있는지
export const isStoragePersistent: boolean = localStorageOrNull !== null;

export const repositories: Repositories = localStorageOrNull
    ? createStorageRepositories(localStorageOrNull)
    : createMemoryRepositories();
