// src/util/roomInput.test.ts
// 방 이름·크기 입력 검증과 복사본 이름 만들기가 규칙대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import { validateRoomName, validateRoomSize, buildCopyName } from './roomInput';
import { ROOM_NAME_MAX } from '../domain/constants';

describe('validateRoomName', () => {
    it('1~30자 이름은 통과한다', () => {
        expect(validateRoomName('내 방')).toBeNull();
        expect(validateRoomName('a')).toBeNull();
        expect(validateRoomName('가'.repeat(30))).toBeNull();
    });

    it('비어 있거나 공백뿐이면 입력을 요청한다', () => {
        expect(validateRoomName('')).toContain('입력해 주세요');
        expect(validateRoomName('   ')).toContain('입력해 주세요');
    });

    it('31자부터는 너무 길다고 알려 준다 (앞뒤 공백은 세지 않음)', () => {
        expect(validateRoomName('가'.repeat(31))).toContain('30자 이하');
        expect(validateRoomName(`  ${'가'.repeat(30)}  `)).toBeNull();
    });
});

describe('validateRoomSize', () => {
    it('100~2000의 정수는 통과한다 (경계 포함)', () => {
        expect(validateRoomSize(100, '가로')).toBeNull();
        expect(validateRoomSize(360, '가로')).toBeNull();
        expect(validateRoomSize(2000, '세로')).toBeNull();
    });

    it('범위를 벗어나면 범위를 알려 준다 (99, 2001)', () => {
        expect(validateRoomSize(99, '가로')).toBe('방 가로는 100~2000cm 사이의 정수로 입력해 주세요.');
        expect(validateRoomSize(2001, '세로')).toBe('방 세로는 100~2000cm 사이의 정수로 입력해 주세요.');
        expect(validateRoomSize(0, '가로')).not.toBeNull();
        expect(validateRoomSize(-5, '가로')).not.toBeNull();
    });

    it('숫자가 아니면(null) 숫자로 입력하라고 알려 준다', () => {
        expect(validateRoomSize(null, '가로')).toBe('방 가로를 숫자로 입력해 주세요.');
        expect(validateRoomSize(null, '세로')).toBe('방 세로를 숫자로 입력해 주세요.');
    });
});

describe('buildCopyName', () => {
    it('이름 뒤에 (복사본)을 붙인다', () => {
        expect(buildCopyName('내 방')).toBe('내 방 (복사본)');
    });

    it('결과가 항상 30자 이내이고, 긴 이름은 앞부분만 남긴다', () => {
        const copy = buildCopyName('가'.repeat(30));

        expect(copy.length).toBeLessThanOrEqual(ROOM_NAME_MAX);
        expect(copy.endsWith(' (복사본)')).toBe(true);
        expect(copy.startsWith('가')).toBe(true);
    });

    it('이름이 딱 맞는 길이(24자)면 그대로 붙인다', () => {
        const name = '가'.repeat(30 - ' (복사본)'.length);
        expect(buildCopyName(name)).toBe(`${name} (복사본)`);
        expect(buildCopyName(name).length).toBe(30);
    });

    it('잘린 이름 끝의 공백은 정리한다', () => {
        // ' (복사본)'은 6글자라 원래 이름은 24글자까지 남음 -> 24번째 글자가 공백인 이름
        const name = `${'가'.repeat(23)} ${'나'.repeat(10)}`;
        expect(buildCopyName(name)).toBe(`${'가'.repeat(23)} (복사본)`);
    });
});
