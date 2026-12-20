// src/storage/memoryRepository.ts
// 주요 기능: 브라우저 저장소를 쓸 수 없을 때(접근 차단 등) 메모리에만 저장하는 대체 구현
// 적용 개념: 같은 인터페이스를 다른 방식으로 구현, Map
// 상호작용 연계: storage/index.ts가 localStorage 사용 가능 여부를 시험한 뒤 불가능하면 이 구현을 선택함.
//               메모리라서 새로고침하면 사라지므로, 앱은 이때 '저장할 수 없어요' 안내를 한 번 보여줌.
//
// localStorage 구현을 그대로 재사용하되 저장소만 메모리(Map)로 바꾼 것이라, 동작과 검증 방식이 완전히 같음

import { createStorageRepositories } from './localStorageRepository';
import type { Repositories, StorageLike } from './repository';

// localStorage와 같은 모양의 메모리 저장소 (문자열만 저장하므로 저장/읽기 때 직렬화 과정도 같음)
export class MemoryStorage implements StorageLike {
    private readonly data = new Map<string, string>();

    get length(): number {
        return this.data.size;
    }

    key(index: number): string | null {
        return Array.from(this.data.keys())[index] ?? null;
    }

    getItem(key: string): string | null {
        return this.data.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        this.data.set(key, value);
    }

    removeItem(key: string): void {
        this.data.delete(key);
    }
}

export const createMemoryRepositories = (): Repositories => createStorageRepositories(new MemoryStorage());
