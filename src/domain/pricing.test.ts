// src/domain/pricing.test.ts
// 총 가격, 품목별 소계, 공간 점유율, 예산 비교 계산이 맞는지 검사
import { describe, it, expect } from 'vitest';
import { calcTotalPrice, buildQuoteLines, calcOccupancyPercent, compareBudget } from './pricing';
import { makeRoom, makeItem, makeObstacle } from './testFactories';

describe('calcTotalPrice', () => {
    it('가구가 없으면 0', () => {
        expect(calcTotalPrice([])).toBe(0);
    });

    it('모든 가구의 가격을 더한다 (겹침 허용 가구도 포함)', () => {
        const items = [
            makeItem({ id: 'a', price: 250000 }),
            makeItem({ id: 'b', price: 60000 }),
            makeItem({ id: 'rug', price: 80000, allowOverlap: true }),
        ];
        expect(calcTotalPrice(items)).toBe(390000);
    });
});

describe('buildQuoteLines', () => {
    it('가구가 없으면 빈 배열', () => {
        expect(buildQuoteLines([])).toEqual([]);
    });

    it('같은 종류·같은 가격은 한 줄로 묶고 수량과 소계를 합친다', () => {
        const items = [
            makeItem({ id: '1', typeId: 'chair', name: '의자', price: 50000 }),
            makeItem({ id: '2', typeId: 'chair', name: '의자', price: 50000 }),
            makeItem({ id: '3', typeId: 'chair', name: '의자', price: 50000 }),
        ];
        expect(buildQuoteLines(items)).toEqual([
            { key: 'chair|50000', name: '의자', unitPrice: 50000, quantity: 3, subtotal: 150000 },
        ]);
    });

    it('같은 종류라도 가격이 다르면 별도 줄이다', () => {
        const items = [
            makeItem({ id: '1', typeId: 'chair', name: '의자', price: 50000 }),
            makeItem({ id: '2', typeId: 'chair', name: '의자', price: 70000 }),
        ];
        const lines = buildQuoteLines(items);

        expect(lines).toHaveLength(2);
        expect(lines.map(l => l.unitPrice)).toEqual([70000, 50000]);
    });

    it('종류(typeId)가 없으면 이름과 가격이 같은 것끼리 묶는다', () => {
        const items = [
            makeItem({ id: '1', typeId: null, name: '내 책상', price: 100000 }),
            makeItem({ id: '2', typeId: null, name: '내 책상', price: 100000 }),
            makeItem({ id: '3', typeId: null, name: '다른 책상', price: 100000 }),
        ];
        const lines = buildQuoteLines(items);

        expect(lines).toHaveLength(2);
        expect(lines.find(l => l.name === '내 책상')?.quantity).toBe(2);
    });

    it('소계가 큰 순서로 정렬한다', () => {
        const items = [
            makeItem({ id: '1', typeId: 'chair', name: '의자', price: 50000 }),
            makeItem({ id: '2', typeId: 'chair', name: '의자', price: 50000 }),
            makeItem({ id: '3', typeId: 'chair', name: '의자', price: 50000 }), // 소계 150,000
            makeItem({ id: '4', typeId: 'sofa', name: '소파', price: 400000 }), // 소계 400,000
        ];
        expect(buildQuoteLines(items).map(l => l.name)).toEqual(['소파', '의자']);
    });

    it('소계가 같으면 이름 가나다순이다', () => {
        const items = [
            makeItem({ id: '1', typeId: 'desk', name: '책상', price: 100000 }),
            makeItem({ id: '2', typeId: 'bed', name: '가구함', price: 100000 }),
        ];
        expect(buildQuoteLines(items).map(l => l.name)).toEqual(['가구함', '책상']);
    });

    it('입력 순서가 달라도 결과가 같다', () => {
        const items = [
            makeItem({ id: '1', typeId: 'a', name: '가', price: 1000 }),
            makeItem({ id: '2', typeId: 'b', name: '나', price: 1000 }),
            makeItem({ id: '3', typeId: 'c', name: '다', price: 2000 }),
        ];
        expect(buildQuoteLines(items)).toEqual(buildQuoteLines([...items].reverse()));
    });
});

describe('calcOccupancyPercent', () => {
    it('가구가 없으면 0', () => {
        expect(calcOccupancyPercent(makeRoom(), [])).toBe(0);
    });

    it('방 400×300(120,000)에 가구 면적 합계 28,800이면 24', () => {
        const items = [1, 2, 3, 4].map(n => makeItem({ id: `d${n}`, width: 120, depth: 60 })); // 7,200 × 4
        expect(calcOccupancyPercent(makeRoom(), items)).toBe(24);
    });

    it('겹침 허용 가구(러그)는 면적에서 제외한다', () => {
        const items = [
            makeItem({ id: 'a', width: 120, depth: 60 }),
            makeItem({ id: 'rug', width: 200, depth: 140, allowOverlap: true }),
        ];
        expect(calcOccupancyPercent(makeRoom(), items)).toBe(6); // 7,200 / 120,000
    });

    it('막힌 영역만큼 사용 가능 면적이 줄어들어 점유율이 올라간다', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ x: 300, y: 200, width: 100, depth: 100 })] }); // 사용 110,000
        const items = [makeItem({ id: 'a', width: 120, depth: 60 }), makeItem({ id: 'b', width: 120, depth: 60 }),
            makeItem({ id: 'c', width: 120, depth: 60 }), makeItem({ id: 'd', width: 120, depth: 60 })];
        expect(calcOccupancyPercent(room, items)).toBe(26.2); // 28,800 / 110,000 = 26.18...
    });

    it('소수 첫째 자리까지 반올림한다 (1/3 -> 33.3)', () => {
        const room = makeRoom({ width: 300, depth: 300 }); // 90,000
        expect(calcOccupancyPercent(room, [makeItem({ width: 300, depth: 100 })])).toBe(33.3);
    });

    it('사용 가능 면적이 0이면 0이다 (0으로 나누지 않는다)', () => {
        const room = makeRoom({ width: 100, depth: 100, obstacles: [makeObstacle({ x: 0, y: 0, width: 100, depth: 100 })] });
        expect(calcOccupancyPercent(room, [makeItem()])).toBe(0);
    });
});

describe('compareBudget', () => {
    it('예산이 없으면 none', () => {
        expect(compareBudget(500000, null)).toEqual({ status: 'none' });
    });

    it('총 가격이 예산보다 작으면 under와 남은 금액', () => {
        expect(compareBudget(500000, 1000000)).toEqual({ status: 'under', diff: 500000 });
    });

    it('총 가격이 예산보다 크면 over와 초과 금액', () => {
        expect(compareBudget(1520000, 1000000)).toEqual({ status: 'over', diff: 520000 });
    });

    it('같으면 equal (예산 0, 총 가격 0도 포함)', () => {
        expect(compareBudget(1000000, 1000000)).toEqual({ status: 'equal', diff: 0 });
        expect(compareBudget(0, 0)).toEqual({ status: 'equal', diff: 0 });
    });
});
