// src/domain/exportLayout.test.ts
// PNG 내보내기 그림의 크기·배치 계산(긴 변 기준 배율, 최소 폭, 중앙 정렬)이 맞는지 검사
import { describe, it, expect } from 'vitest';
import { computeExportLayout } from './exportLayout';

describe('computeExportLayout', () => {
    it('긴 변이 1500px가 되는 배율로 계산한다 (세로로 긴 방 360×600)', () => {
        const layout = computeExportLayout({ width: 360, depth: 600 });

        expect(layout.scale).toBe(2.5);
        expect(layout.roomWidth).toBe(900);
        expect(layout.roomHeight).toBe(1500);
    });

    it('가로로 긴 방도 같은 기준이다 (2000×1000 -> 1500×750)', () => {
        const layout = computeExportLayout({ width: 2000, depth: 1000 });

        expect(layout.scale).toBe(0.75);
        expect(layout.roomWidth).toBe(1500);
        expect(layout.roomHeight).toBe(750);
    });

    it('전체 그림은 방 + 좌우 여백, 머리글·바닥글을 포함한다', () => {
        const layout = computeExportLayout({ width: 360, depth: 600 });

        expect(layout.canvasWidth).toBe(1040); // 900 + 70×2
        expect(layout.canvasHeight).toBe(1670); // 90 + 1500 + 80
        expect(layout.roomX).toBe(70);
        expect(layout.roomY).toBe(90);
    });

    it('좁고 긴 방도 최소 폭(900px)을 확보하고 방을 가운데 놓는다', () => {
        const layout = computeExportLayout({ width: 100, depth: 2000 });

        expect(layout.roomWidth).toBe(75);
        expect(layout.canvasWidth).toBe(900);
        expect(layout.roomX).toBe(413); // (900 - 75) / 2 = 412.5 -> 반올림
    });

    it('글자 크기는 최종 이미지에서 약 18px이 되도록 cm로 환산한다', () => {
        const layout = computeExportLayout({ width: 360, depth: 600 });
        expect(layout.labelSize * layout.scale).toBeCloseTo(18);
    });

    it('방 크기가 달라도 모든 값은 정수 px이다 (소수 반올림)', () => {
        const layout = computeExportLayout({ width: 333, depth: 777 });
        for (const value of [layout.roomWidth, layout.roomHeight, layout.canvasWidth, layout.canvasHeight, layout.roomX]) {
            expect(Number.isInteger(value)).toBe(true);
        }
    });
});
