// src/data/presets.test.ts
// 프리셋 가구 데이터가 명세(28종, 범위, 겹침 허용은 러그 2종뿐)를 지키는지 검사
import { describe, it, expect } from 'vitest';
import { PRESETS, CATEGORY_LABELS, getPresetById } from './presets';
import { parseFurnitureType } from '../domain/schema';
import { FURNITURE_MAX, FURNITURE_MIN, FURNITURE_NAME_MAX, PRICE_MAX } from '../domain/constants';

describe('PRESETS', () => {
    it('28종이다', () => {
        expect(PRESETS).toHaveLength(28);
    });

    it('id가 모두 다르다', () => {
        expect(new Set(PRESETS.map(p => p.id)).size).toBe(PRESETS.length);
    });

    it('모든 프리셋이 크기·가격·이름·색 범위를 만족한다', () => {
        for (const type of PRESETS) {
            expect(type.width, type.id).toBeGreaterThanOrEqual(FURNITURE_MIN);
            expect(type.width, type.id).toBeLessThanOrEqual(FURNITURE_MAX);
            expect(type.depth, type.id).toBeGreaterThanOrEqual(FURNITURE_MIN);
            expect(type.depth, type.id).toBeLessThanOrEqual(FURNITURE_MAX);
            expect(Number.isInteger(type.price), type.id).toBe(true);
            expect(type.price, type.id).toBeGreaterThanOrEqual(0);
            expect(type.price, type.id).toBeLessThanOrEqual(PRICE_MAX);
            expect(type.name.length, type.id).toBeGreaterThanOrEqual(1);
            expect(type.name.length, type.id).toBeLessThanOrEqual(FURNITURE_NAME_MAX);
            expect(type.color, type.id).toMatch(/^#[0-9A-Fa-f]{6}$/);
            expect(type.isPreset, type.id).toBe(true);
        }
    });

    it('겹침 허용 가구는 러그 2종뿐이다', () => {
        const overlappable = PRESETS.filter(p => p.allowOverlap).map(p => p.id);
        expect(overlappable.sort()).toEqual(['rug-large', 'rug-small']);
    });

    it('카테고리별 개수: 침실 8, 거실 6, 주방·식당 4, 서재·사무 3, 수납 3, 기타 4', () => {
        const count = (category: string) => PRESETS.filter(p => p.category === category).length;

        expect(count('bedroom')).toBe(8);
        expect(count('living')).toBe(6);
        expect(count('dining')).toBe(4);
        expect(count('office')).toBe(3);
        expect(count('storage')).toBe(3);
        expect(count('etc')).toBe(4);
        expect(count('custom')).toBe(0);
    });

    it('모든 카테고리에 표시 이름이 있다', () => {
        for (const type of PRESETS) {
            expect(CATEGORY_LABELS[type.category].length).toBeGreaterThan(0);
        }
        expect(CATEGORY_LABELS.custom).toBe('내 가구');
    });

    it('같은 검증(parseFurnitureType)을 통과한다 (사용자 지정 가구와 같은 기준)', () => {
        for (const type of PRESETS) {
            expect(parseFurnitureType(type), type.id).not.toBeNull();
        }
    });
});

describe('getPresetById', () => {
    it('id로 프리셋을 찾고, 없으면 undefined', () => {
        expect(getPresetById('bed-single')?.name).toBe('싱글 침대');
        expect(getPresetById('없는-id')).toBeUndefined();
    });
});
