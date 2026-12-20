// src/storage/messages.test.ts
// 저장 실패 이유마다 사용자용 문구가 있는지 검사
import { describe, it, expect } from 'vitest';
import { getSaveFailureMessage } from './messages';

describe('getSaveFailureMessage', () => {
    it('이유마다 서로 다른 문구를 돌려준다', () => {
        const messages = (['quota', 'unavailable', 'unknown'] as const).map(getSaveFailureMessage);

        expect(messages.every(message => message.length > 0)).toBe(true);
        expect(new Set(messages).size).toBe(3);
    });

    it('저장 공간이 가득 찬 경우에는 방을 삭제하라고 안내한다', () => {
        expect(getSaveFailureMessage('quota')).toContain('삭제');
    });
});
