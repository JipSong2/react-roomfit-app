// src/domain/messages.test.ts
// 모든 실패 코드에 사용자용 문구가 있고, 개수가 들어가는 문구가 올바르게 만들어지는지 검사
import { describe, it, expect } from 'vitest';
import { FAILURE_MESSAGES, getFailureMessage } from './messages';
import type { FailureCode } from './commands';

describe('FAILURE_MESSAGES', () => {
    it('모든 실패 코드에 비어 있지 않은 문구가 있다', () => {
        const codes = Object.keys(FAILURE_MESSAGES) as FailureCode[];

        expect(codes).toHaveLength(11);
        for (const code of codes) {
            expect(FAILURE_MESSAGES[code].length).toBeGreaterThan(0);
        }
    });
});

describe('getFailureMessage', () => {
    it('개수가 없으면 기본 문구를 돌려준다', () => {
        expect(getFailureMessage('out-of-room')).toBe('방 밖으로는 놓을 수 없어요');
        expect(getFailureMessage('resize-conflict')).toBe(FAILURE_MESSAGES['resize-conflict']);
    });

    it('방 크기 변경 충돌은 개수를 넣어 구체적으로 알려준다', () => {
        expect(getFailureMessage('resize-conflict', 3)).toBe('이 크기로 줄이면 3개 항목이 방 밖으로 나가거나 겹쳐요');
    });

    it('구역·문 변경이 가구와 부딪히면 개수를 넣어 알려준다', () => {
        expect(getFailureMessage('item-conflict', 2)).toBe('이미 놓인 가구 2개와 겹쳐서 적용할 수 없어요');
    });

    it('개수가 의미 없는 코드는 개수를 줘도 기본 문구다', () => {
        expect(getFailureMessage('locked', 5)).toBe(FAILURE_MESSAGES.locked);
    });
});
