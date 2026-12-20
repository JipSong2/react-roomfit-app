// src/util/furnitureInput.test.ts
// 사용자 지정 가구 입력 검증이 범위 경계와 잘못된 입력을 올바르게 처리하는지 검사
import { describe, it, expect } from 'vitest';
import { validateFurnitureForm } from './furnitureInput';
import type { FurnitureFormInput } from './furnitureInput';

const valid: FurnitureFormInput = {
    name: '벙커침대',
    widthText: '100',
    depthText: '210',
    priceText: '350000',
    color: '#a5b4fc',
};

describe('validateFurnitureForm - 정상', () => {
    it('모두 올바르면 오류가 없고 숫자로 바꾼 값을 돌려준다', () => {
        expect(validateFurnitureForm(valid)).toEqual({
            errors: {},
            value: { name: '벙커침대', width: 100, depth: 210, price: 350000, color: '#a5b4fc' },
        });
    });

    it('이름 앞뒤 공백은 지우고, 가격의 쉼표는 허용한다', () => {
        const result = validateFurnitureForm({ ...valid, name: '  벙커침대  ', priceText: '350,000' });

        expect(result.value).toMatchObject({ name: '벙커침대', price: 350000 });
    });

    it('가격 0원과 최대 가격은 통과한다', () => {
        expect(validateFurnitureForm({ ...valid, priceText: '0' }).value?.price).toBe(0);
        expect(validateFurnitureForm({ ...valid, priceText: '100000000' }).value?.price).toBe(100_000_000);
    });
});

describe('validateFurnitureForm - 이름', () => {
    it('비어 있거나 공백뿐이면 오류', () => {
        expect(validateFurnitureForm({ ...valid, name: '' }).errors.name).toContain('입력해 주세요');
        expect(validateFurnitureForm({ ...valid, name: '   ' }).errors.name).toContain('입력해 주세요');
    });

    it('20자는 통과, 21자는 오류', () => {
        expect(validateFurnitureForm({ ...valid, name: '가'.repeat(20) }).errors.name).toBeUndefined();
        expect(validateFurnitureForm({ ...valid, name: '가'.repeat(21) }).errors.name).toContain('20자 이하');
    });
});

describe('validateFurnitureForm - 크기', () => {
    it('10~500은 통과 (경계 포함)', () => {
        const result = validateFurnitureForm({ ...valid, widthText: '10', depthText: '500' });
        expect(result.errors).toEqual({});
    });

    it('9, 501은 범위 오류를 알려 준다', () => {
        expect(validateFurnitureForm({ ...valid, widthText: '9' }).errors.width).toBe('가로는 10~500cm 사이의 정수로 입력해 주세요.');
        expect(validateFurnitureForm({ ...valid, depthText: '501' }).errors.depth).toBe('세로는 10~500cm 사이의 정수로 입력해 주세요.');
    });

    it('숫자가 아니거나 소수면 숫자로 입력하라고 알려 준다', () => {
        expect(validateFurnitureForm({ ...valid, widthText: '' }).errors.width).toBe('가로를 숫자로 입력해 주세요.');
        expect(validateFurnitureForm({ ...valid, depthText: '10.5' }).errors.depth).toBe('세로를 숫자로 입력해 주세요.');
        expect(validateFurnitureForm({ ...valid, widthText: '100cm' }).errors.width).toBe('가로를 숫자로 입력해 주세요.');
    });
});

describe('validateFurnitureForm - 가격과 색', () => {
    it('음수, 상한 초과, 숫자 아님은 오류', () => {
        expect(validateFurnitureForm({ ...valid, priceText: '-1' }).errors.price).toContain('0~100,000,000원');
        expect(validateFurnitureForm({ ...valid, priceText: '100000001' }).errors.price).toContain('0~100,000,000원');
        expect(validateFurnitureForm({ ...valid, priceText: '' }).errors.price).toContain('숫자로');
        expect(validateFurnitureForm({ ...valid, priceText: '만원' }).errors.price).toContain('숫자로');
    });

    it('색은 #rrggbb 형식이어야 한다 (대소문자 모두 허용)', () => {
        expect(validateFurnitureForm({ ...valid, color: '#A5B4FC' }).errors.color).toBeUndefined();
        expect(validateFurnitureForm({ ...valid, color: 'red' }).errors.color).toBeDefined();
        expect(validateFurnitureForm({ ...valid, color: '#fff' }).errors.color).toBeDefined();
        expect(validateFurnitureForm({ ...valid, color: '' }).errors.color).toBeDefined();
    });
});

describe('validateFurnitureForm - 여러 오류', () => {
    it('틀린 필드를 모두 알려 주고 값은 null이다', () => {
        const result = validateFurnitureForm({ name: '', widthText: '5', depthText: 'x', priceText: '-3', color: 'blue' });

        expect(Object.keys(result.errors).sort()).toEqual(['color', 'depth', 'name', 'price', 'width']);
        expect(result.value).toBeNull();
    });
});
