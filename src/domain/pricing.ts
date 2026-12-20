// src/domain/pricing.ts
// 주요 기능: 견적 계산 - 총 가격, 품목별 소계, 공간 점유율, 예산 비교
// 적용 개념: 순수 함수, 그룹핑(묶어서 세기), 반올림
// 상호작용 연계: 에디터 오른쪽 견적 패널(BudgetPanel), 결과 화면, 방 목록 카드(총 가격), 구매 목록 내보내기(quoteExport.ts)에서 사용.
//
// [점유율 정의 - 요구사항_명세서.md FR-EST-02]
//   점유율(%) = 가구 면적 합계 ÷ 사용 가능 면적 × 100
//   - 가구 면적 합계: '겹침 허용이 아닌' 가구의 (가로 × 세로) 합 (러그 등은 제외)
//   - 사용 가능 면적: 방 면적 - 막힌 영역의 합집합 면적
//   - 소수 첫째 자리까지 반올림, 사용 가능 면적이 0이면 0%

import type { PlacedItem, RoomSpec } from '../types/domain';
import { getUsableArea } from './room';

export interface QuoteLine {
    key: string; // 묶음 키 (같은 종류 + 같은 단가)
    name: string;
    unitPrice: number;
    quantity: number;
    subtotal: number;
}

export type BudgetStatus =
    | { status: 'none' } // 예산을 정하지 않음
    | { status: 'under' | 'over' | 'equal'; diff: number }; // diff = |총 가격 - 예산|

// 배치된 모든 가구의 가격 합계 (겹침 허용 가구 포함)
export const calcTotalPrice = (items: PlacedItem[]): number =>
    items.reduce((sum, item) => sum + item.price, 0);

// 품목별 소계 표: 같은 종류(typeId, 없으면 이름)이면서 가격이 같은 가구끼리 묶음
//   - 같은 종류라도 가격이 다르면(사용자가 나중에 가격을 바꾼 경우 등) 별도 줄
//   - 정렬: 소계 큰 순, 같으면 이름 가나다순, 그래도 같으면 키 순 (항상 같은 결과)
export const buildQuoteLines = (items: PlacedItem[]): QuoteLine[] => {
    const lines = new Map<string, QuoteLine>();

    for (const item of items) {
        const key = `${item.typeId ?? `n:${item.name}`}|${item.price}`;
        const existing = lines.get(key);

        if (existing) {
            existing.quantity += 1;
            existing.subtotal += item.price;
        } else {
            lines.set(key, {
                key,
                name: item.name,
                unitPrice: item.price,
                quantity: 1,
                subtotal: item.price,
            });
        }
    }

    return Array.from(lines.values()).sort(
        (a, b) =>
            b.subtotal - a.subtotal ||
            a.name.localeCompare(b.name, 'ko') ||
            a.key.localeCompare(b.key)
    );
};

// 공간 점유율(%). 예) 방 400×300에 가구 면적 합계 28,800 -> 24
export const calcOccupancyPercent = (room: RoomSpec, items: PlacedItem[]): number => {
    const usableArea = getUsableArea(room);
    if (usableArea <= 0) return 0;

    const furnitureArea = items
        .filter(item => !item.allowOverlap)
        .reduce((sum, item) => sum + item.width * item.depth, 0);

    // 소수 첫째 자리 반올림: 정수 계산으로 부동소수 오차를 줄임 (예: 33.333... -> 33.3)
    return Math.round((furnitureArea * 1000) / usableArea) / 10;
};

// 총 가격과 목표 예산 비교. budget이 null이면 예산 없음
export const compareBudget = (total: number, budget: number | null): BudgetStatus => {
    if (budget === null) return { status: 'none' };

    const diff = Math.abs(total - budget);
    if (total > budget) return { status: 'over', diff };
    if (total < budget) return { status: 'under', diff };
    return { status: 'equal', diff: 0 };
};
