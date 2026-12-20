// src/domain/constants.test.ts
// 상수들의 관계(최솟값 < 최댓값, 기본값이 범위 안)가 어긋나지 않았는지 검사
import { describe, it, expect } from 'vitest';
import {
    ROOM_MIN,
    ROOM_MAX,
    DOOR_MIN,
    DOOR_MAX,
    DOOR_DEFAULT,
    WINDOW_MIN,
    WINDOW_MAX,
    WINDOW_DEFAULT,
    FURNITURE_MIN,
    FURNITURE_MAX,
    SCALE_MIN,
    SCALE_MAX,
    GRID_SIZES,
    GRID_DEFAULT,
    OBSTACLE_MIN,
} from './constants';

describe('상수 관계', () => {
    it('최솟값은 최댓값보다 작다', () => {
        expect(ROOM_MIN).toBeLessThan(ROOM_MAX);
        expect(DOOR_MIN).toBeLessThan(DOOR_MAX);
        expect(WINDOW_MIN).toBeLessThan(WINDOW_MAX);
        expect(FURNITURE_MIN).toBeLessThan(FURNITURE_MAX);
        expect(SCALE_MIN).toBeLessThan(SCALE_MAX);
    });

    it('문·창문의 기본 너비는 허용 범위 안에 있다', () => {
        expect(DOOR_DEFAULT).toBeGreaterThanOrEqual(DOOR_MIN);
        expect(DOOR_DEFAULT).toBeLessThanOrEqual(DOOR_MAX);
        expect(WINDOW_DEFAULT).toBeGreaterThanOrEqual(WINDOW_MIN);
        expect(WINDOW_DEFAULT).toBeLessThanOrEqual(WINDOW_MAX);
    });

    it('기본 격자 간격은 선택 가능한 격자 간격 중 하나다', () => {
        expect(GRID_SIZES).toContain(GRID_DEFAULT);
    });

    it('배치 불가 구역 최소 크기는 방 최소 크기보다 작다', () => {
        expect(OBSTACLE_MIN).toBeLessThan(ROOM_MIN);
    });
});
