// src/domain/quoteExport.test.ts
// 구매 목록 CSV·텍스트 문자열이 형식대로 만들어지는지 검사
import { describe, it, expect } from 'vitest';
import { buildQuoteCsv, buildQuoteText } from './quoteExport';
import type { QuoteLine } from './pricing';

const line = (name: string, unitPrice: number, quantity: number): QuoteLine => ({
    key: `${name}|${unitPrice}`,
    name,
    unitPrice,
    quantity,
    subtotal: unitPrice * quantity,
});

describe('buildQuoteCsv', () => {
    it('머리글, 품목 행, 합계 행을 \\r\\n으로 이어서 만든다', () => {
        const csv = buildQuoteCsv([line('싱글 침대', 250000, 1), line('책상, 큰 것', 190000, 2)], 630000);

        expect(csv).toBe(
            [
                '품목,단가(원),수량,소계(원)',
                '싱글 침대,250000,1,250000',
                '"책상, 큰 것",190000,2,380000',
                '합계,,,630000',
            ].join('\r\n')
        );
    });

    it('가구가 없으면 머리글과 합계 0만 있다', () => {
        expect(buildQuoteCsv([], 0)).toBe('품목,단가(원),수량,소계(원)\r\n합계,,,0');
    });

    it('큰따옴표는 두 번 써서 이스케이프한다', () => {
        const csv = buildQuoteCsv([line('가구 "특별"', 1000, 1)], 1000);
        expect(csv.split('\r\n')[1]).toBe('"가구 ""특별""",1000,1,1000');
    });

    it('줄바꿈이 들어간 이름은 큰따옴표로 감싼다', () => {
        const csv = buildQuoteCsv([line('가구\n이름', 1000, 1)], 1000);
        expect(csv).toContain('"가구\n이름",1000,1,1000');
    });

    it('엑셀이 수식으로 실행하지 않도록 = + - @ 로 시작하는 이름 앞에 작은따옴표를 붙인다', () => {
        for (const name of ['=SUM(1)', '+1', '-1', '@cmd']) {
            const row = buildQuoteCsv([line(name, 1000, 1)], 1000).split('\r\n')[1];
            expect(row.startsWith(`'${name},`)).toBe(true);
        }
    });

    it('수식 방지와 쉼표 이스케이프가 함께 필요하면 둘 다 적용한다', () => {
        const row = buildQuoteCsv([line('=1,2', 1000, 1)], 1000).split('\r\n')[1];
        expect(row).toBe(`"'=1,2",1000,1,1000`);
    });

    it('BOM은 붙이지 않는다 (다운로드할 때 붙임)', () => {
        expect(buildQuoteCsv([], 0).startsWith('\uFEFF')).toBe(false);
    });
});

describe('buildQuoteText', () => {
    it('방 이름, 품목 줄, 합계를 줄바꿈으로 이어서 만든다', () => {
        const text = buildQuoteText('내 원룸', [line('싱글 침대', 250000, 1), line('책상', 190000, 2)], 630000);

        expect(text).toBe(
            ['[내 원룸] 구매 목록', '- 싱글 침대 × 1 = 250,000원', '- 책상 × 2 = 380,000원', '합계: 630,000원'].join('\n')
        );
    });

    it('가구가 없으면 안내 문구와 합계 0원', () => {
        expect(buildQuoteText('빈 방', [], 0)).toBe('[빈 방] 구매 목록\n- (배치된 가구가 없어요)\n합계: 0원');
    });
});
