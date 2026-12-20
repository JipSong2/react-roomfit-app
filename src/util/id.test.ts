// src/util/id.test.ts
// ID 생성 함수가 비어 있지 않고 서로 겹치지 않는 값을 만드는지 검사
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createId } from './id';

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('createId', () => {
    it('비어 있지 않은 문자열을 만든다', () => {
        const id = createId();
        expect(typeof id).toBe('string');
        expect(id.length).toBeGreaterThan(0);
    });

    it('여러 번 만들어도 서로 다른 값이다', () => {
        const ids = new Set(Array.from({ length: 1000 }, () => createId()));
        expect(ids.size).toBe(1000);
    });

    it('crypto.randomUUID를 쓸 수 없는 환경에서도 대체 방식으로 만든다', () => {
        vi.stubGlobal('crypto', undefined);
        const id = createId();
        expect(id).toMatch(/^[a-z0-9]+-[a-z0-9]+$/);
    });
});
