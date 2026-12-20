// src/domain/catalog.ts
// 주요 기능: 카탈로그 목록 걸러내기 - 탭(전체/즐겨찾기/내 가구/카테고리)과 이름 검색
// 적용 개념: 순수 함수, 배열 filter, 부분 문자열 검색
// 상호작용 연계: 에디터의 CatalogPanel이 프리셋 + 사용자 지정 가구 목록에 이 함수를 적용해서 보여줌. (FR-CAT-01·02)
//
// 순서는 입력 목록의 순서를 그대로 유지함 (프리셋이 정의된 순서, 그다음 사용자 지정 가구)

import type { FurnitureCategory, FurnitureType } from '../types/domain';

export type CatalogTab = 'all' | 'favorites' | 'custom' | Exclude<FurnitureCategory, 'custom'>;

// 사용 예시: filterCatalog(allTypes, 'bedroom', '침대', new Set(['bed-single']))
export const filterCatalog = (
    types: FurnitureType[],
    tab: CatalogTab,
    query: string,
    favoriteIds: ReadonlySet<string>
): FurnitureType[] => {
    const keyword = query.trim().toLowerCase();

    return types.filter(type => {
        const inTab =
            tab === 'all' ||
            (tab === 'favorites' && favoriteIds.has(type.id)) ||
            (tab === 'custom' && !type.isPreset) ||
            type.category === tab;

        return inTab && (keyword === '' || type.name.toLowerCase().includes(keyword));
    });
};
