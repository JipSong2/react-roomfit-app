// src/domain/furniture.test.ts
// 가구 종류에서 배치용 가구를 만들 때 값이 올바르게 복사되는지 검사
import { describe, it, expect } from 'vitest';
import { createItemFromType } from './furniture';
import type { FurnitureType } from '../types/domain';

const sofa: FurnitureType = {
    id: 'sofa-3',
    name: '3인 소파',
    category: 'living',
    width: 210,
    depth: 90,
    price: 600000,
    color: '#FCD34D',
    allowOverlap: false,
    isPreset: true,
};

describe('createItemFromType', () => {
    it('종류의 이름·크기·가격·색·겹침 허용을 복사하고 종류 id를 기억한다', () => {
        expect(createItemFromType(sofa, 'item-1', 120, 30)).toEqual({
            id: 'item-1',
            typeId: 'sofa-3',
            name: '3인 소파',
            width: 210,
            depth: 90,
            price: 600000,
            color: '#FCD34D',
            allowOverlap: false,
            x: 120,
            y: 30,
            rotation: 0,
            locked: false,
        });
    });

    it('회전 값을 지정할 수 있다', () => {
        expect(createItemFromType(sofa, 'item-1', 0, 0, 180).rotation).toBe(180);
    });

    it('만든 뒤 원본 종류를 고쳐도 가구는 변하지 않는다 (스냅샷)', () => {
        const type = { ...sofa };
        const item = createItemFromType(type, 'item-1', 0, 0);
        type.price = 1;
        type.name = '바뀐 이름';

        expect(item.price).toBe(600000);
        expect(item.name).toBe('3인 소파');
    });

    it('겹침 허용 가구는 그 값을 그대로 가진다', () => {
        const rug: FurnitureType = { ...sofa, id: 'rug', allowOverlap: true };
        expect(createItemFromType(rug, 'r1', 0, 0).allowOverlap).toBe(true);
    });
});
