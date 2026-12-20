// src/domain/measure.test.ts
// 가구에서 방 벽까지의 거리 계산이 맞는지 검사
import { describe, it, expect } from 'vitest';
import { getWallDistances } from './measure';
import { makeRoom, rect } from './testFactories';

describe('getWallDistances (방 400×300)', () => {
    const room = makeRoom();

    it('가구 (50,20,100,60)의 위 20, 왼쪽 50, 오른쪽 250, 아래 220', () => {
        expect(getWallDistances(room, rect(50, 20, 100, 60))).toEqual({
            top: 20,
            left: 50,
            right: 250,
            bottom: 220,
        });
    });

    it('벽에 붙어 있으면 그 방향 거리는 0이다', () => {
        expect(getWallDistances(room, rect(0, 0, 100, 60))).toMatchObject({ top: 0, left: 0 });
        expect(getWallDistances(room, rect(300, 240, 100, 60))).toMatchObject({ right: 0, bottom: 0 });
    });

    it('방 전체를 채우면 네 방향 모두 0이다', () => {
        expect(getWallDistances(room, rect(0, 0, 400, 300))).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    });
});
