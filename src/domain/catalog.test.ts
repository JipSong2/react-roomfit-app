// src/domain/catalog.test.ts
// 카탈로그의 탭 분류와 이름 검색이 의도대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import { filterCatalog } from './catalog';
import type { FurnitureType } from '../types/domain';

const type = (id: string, name: string, category: FurnitureType['category'], isPreset = true): FurnitureType => ({
    id,
    name,
    category,
    width: 100,
    depth: 50,
    price: 1000,
    color: '#cccccc',
    allowOverlap: false,
    isPreset,
});

const types = [
    type('bed', '싱글 침대', 'bedroom'),
    type('wardrobe', '옷장', 'bedroom'),
    type('sofa', '3인 소파', 'living'),
    type('desk', '책상', 'office'),
    type('mine', '내 침대', 'custom', false),
    type('mine2', '벙커', 'custom', false),
];

const ids = (list: FurnitureType[]) => list.map(t => t.id);
const noFavorites = new Set<string>();

describe('filterCatalog - 탭', () => {
    it('전체는 모두 보여주고 입력 순서를 유지한다', () => {
        expect(ids(filterCatalog(types, 'all', '', noFavorites))).toEqual(['bed', 'wardrobe', 'sofa', 'desk', 'mine', 'mine2']);
    });

    it('카테고리 탭은 그 카테고리만 보여준다', () => {
        expect(ids(filterCatalog(types, 'bedroom', '', noFavorites))).toEqual(['bed', 'wardrobe']);
        expect(ids(filterCatalog(types, 'living', '', noFavorites))).toEqual(['sofa']);
        expect(ids(filterCatalog(types, 'storage', '', noFavorites))).toEqual([]);
    });

    it('내 가구 탭은 사용자 지정 가구만 보여준다', () => {
        expect(ids(filterCatalog(types, 'custom', '', noFavorites))).toEqual(['mine', 'mine2']);
    });

    it('즐겨찾기 탭은 프리셋·사용자 지정 구분 없이 즐겨찾기한 것만 보여준다', () => {
        const favorites = new Set(['bed', 'mine', '없는-id']);
        expect(ids(filterCatalog(types, 'favorites', '', favorites))).toEqual(['bed', 'mine']);
    });

    it('즐겨찾기가 없으면 즐겨찾기 탭은 비어 있다', () => {
        expect(filterCatalog(types, 'favorites', '', noFavorites)).toEqual([]);
    });
});

describe('filterCatalog - 검색', () => {
    it('이름에 검색어가 들어 있는 것만 보여준다', () => {
        expect(ids(filterCatalog(types, 'all', '침대', noFavorites))).toEqual(['bed', 'mine']);
    });

    it('앞뒤 공백은 무시하고, 영문은 대소문자를 구분하지 않는다', () => {
        expect(ids(filterCatalog(types, 'all', '  소파  ', noFavorites))).toEqual(['sofa']);

        const english = [type('a', 'Desk Lamp', 'etc')];
        expect(ids(filterCatalog(english, 'all', 'desk', noFavorites))).toEqual(['a']);
        expect(ids(filterCatalog(english, 'all', 'LAMP', noFavorites))).toEqual(['a']);
    });

    it('탭과 검색을 함께 적용한다', () => {
        expect(ids(filterCatalog(types, 'bedroom', '침대', noFavorites))).toEqual(['bed']);
        expect(ids(filterCatalog(types, 'custom', '침대', noFavorites))).toEqual(['mine']);
    });

    it('검색 결과가 없으면 빈 배열', () => {
        expect(filterCatalog(types, 'all', '없는가구', noFavorites)).toEqual([]);
    });

    it('공백뿐인 검색어는 검색하지 않는 것과 같다', () => {
        expect(filterCatalog(types, 'all', '   ', noFavorites)).toHaveLength(6);
    });
});

describe('filterCatalog - 안전', () => {
    it('입력 목록을 수정하지 않는다', () => {
        const copy = [...types];
        filterCatalog(types, 'bedroom', '침대', noFavorites);
        expect(types).toEqual(copy);
    });
});
