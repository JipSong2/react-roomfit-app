// src/data/presets.ts
// 주요 기능: 앱에 내장된 프리셋 가구 28종과 카테고리 이름
// 적용 개념: 정적 데이터, 헬퍼 함수로 중복 줄이기
// 상호작용 연계: 에디터 카탈로그(4단계), 시작 템플릿(data/templates.ts), 즐겨찾기가 이 데이터를 사용.
//               프리셋은 수정·삭제할 수 없고 즐겨찾기만 가능. 가격은 '예시용 임의 값'이며 실제 시세가 아님.
//
// 크기는 cm (width = 가로, depth = 세로). 러그 2종만 '겹침 허용'(다른 가구 아래에 깔 수 있음)

import type { FurnitureCategory, FurnitureType } from '../types/domain';

// 카테고리 표시 이름 (카탈로그 탭에서 사용)
export const CATEGORY_LABELS: Record<FurnitureCategory, string> = {
    bedroom: '침실',
    living: '거실',
    dining: '주방·식당',
    office: '서재·사무',
    storage: '수납',
    etc: '기타',
    custom: '내 가구',
};

// 카테고리별 기본 색 (임시 팔레트). 사용자 지정 가구는 색을 직접 고름
const CATEGORY_COLORS: Record<Exclude<FurnitureCategory, 'custom'>, string> = {
    bedroom: '#A5B4FC',
    living: '#FCD34D',
    dining: '#86EFAC',
    office: '#93C5FD',
    storage: '#D8B4FE',
    etc: '#FDBA74',
};

const preset = (
    id: string,
    name: string,
    category: Exclude<FurnitureCategory, 'custom'>,
    width: number,
    depth: number,
    price: number,
    allowOverlap = false
): FurnitureType => ({
    id,
    name,
    category,
    width,
    depth,
    price,
    color: CATEGORY_COLORS[category],
    allowOverlap,
    isPreset: true,
});

export const PRESETS: FurnitureType[] = [
    // 침실
    preset('bed-single', '싱글 침대', 'bedroom', 110, 210, 250000),
    preset('bed-super-single', '슈퍼싱글 침대', 'bedroom', 130, 210, 320000),
    preset('bed-queen', '퀸 침대', 'bedroom', 165, 215, 450000),
    preset('bed-king', '킹 침대', 'bedroom', 195, 215, 580000),
    preset('nightstand', '협탁', 'bedroom', 40, 40, 60000),
    preset('wardrobe', '옷장(2도어)', 'bedroom', 120, 60, 280000),
    preset('dresser', '화장대', 'bedroom', 100, 45, 150000),
    preset('chest', '서랍장', 'bedroom', 80, 45, 120000),
    // 거실
    preset('sofa-2', '2인 소파', 'living', 150, 85, 400000),
    preset('sofa-3', '3인 소파', 'living', 210, 90, 600000),
    preset('armchair', '1인 소파', 'living', 80, 80, 200000),
    preset('coffee-table', '소파 테이블', 'living', 100, 50, 90000),
    preset('tv-stand', 'TV장', 'living', 150, 40, 130000),
    preset('bookshelf', '책장', 'living', 80, 30, 90000),
    // 주방·식당
    preset('dining-4', '식탁(4인)', 'dining', 120, 75, 250000),
    preset('dining-6', '식탁(6인)', 'dining', 180, 85, 380000),
    preset('dining-chair', '식탁 의자', 'dining', 45, 50, 50000),
    preset('fridge', '냉장고', 'dining', 70, 75, 900000),
    // 서재·사무
    preset('desk-120', '책상(120)', 'office', 120, 60, 130000),
    preset('desk-160', '책상(160)', 'office', 160, 70, 190000),
    preset('office-chair', '사무용 의자', 'office', 55, 55, 120000),
    // 수납
    preset('shoe-rack', '신발장', 'storage', 80, 35, 110000),
    preset('hanger', '행거', 'storage', 120, 50, 60000),
    preset('cabinet', '수납장', 'storage', 80, 40, 100000),
    // 기타
    preset('rug-large', '러그(대)', 'etc', 200, 140, 80000, true),
    preset('rug-small', '러그(소)', 'etc', 120, 80, 40000, true),
    preset('washer', '세탁기', 'etc', 60, 65, 600000),
    preset('plant', '화분', 'etc', 40, 40, 30000),
];

const presetsById = new Map(PRESETS.map(type => [type.id, type]));

// id로 프리셋 찾기. 없으면 undefined
export const getPresetById = (id: string): FurnitureType | undefined => presetsById.get(id);
