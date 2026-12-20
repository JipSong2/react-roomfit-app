// src/util/furnitureInput.ts
// 주요 기능: 사용자 지정 가구 등록·수정 폼의 입력 검증 (이름, 가로·세로, 가격, 색)
// 적용 개념: 입력 검증 함수 (필드별 오류 문구 + 모두 올바르면 숫자로 바꾼 값), 정규식
// 상호작용 연계: CustomFurnitureForm이 입력할 때마다 호출해서 오류를 보여주고, 모두 올바를 때만 저장을 허용함. (FR-CAT-03)
//               범위는 domain/constants.ts (이름 1~20자, 크기 10~500cm, 가격 0~100,000,000원)이며
//               저장 데이터 검증(domain/schema.ts의 parseFurnitureType)과 같은 기준임.

import {
    FURNITURE_MAX,
    FURNITURE_MIN,
    FURNITURE_NAME_MAX,
    PRICE_MAX,
} from '../domain/constants';
import { parseInteger } from './parse';

export interface FurnitureFormInput {
    name: string;
    widthText: string;
    depthText: string;
    priceText: string;
    color: string; // '#rrggbb'
}

export interface FurnitureFormErrors {
    name?: string;
    width?: string;
    depth?: string;
    price?: string;
    color?: string;
}

export interface FurnitureFormValue {
    name: string; // 앞뒤 공백 제거됨
    width: number;
    depth: number;
    price: number;
    color: string;
}

export interface FurnitureFormResult {
    errors: FurnitureFormErrors;
    value: FurnitureFormValue | null; // 오류가 하나도 없을 때만 값이 있음
}

const validateSize = (value: number | null, label: '가로' | '세로'): string | null => {
    if (value === null) return `${label}를 숫자로 입력해 주세요.`;
    if (value < FURNITURE_MIN || value > FURNITURE_MAX) {
        return `${label}는 ${FURNITURE_MIN}~${FURNITURE_MAX}cm 사이의 정수로 입력해 주세요.`;
    }
    return null;
};

// 사용 예시: validateFurnitureForm({ name: '벙커침대', widthText: '100', depthText: '210', priceText: '350,000', color: '#a5b4fc' })
export const validateFurnitureForm = (input: FurnitureFormInput): FurnitureFormResult => {
    const errors: FurnitureFormErrors = {};

    const name = input.name.trim();
    if (name.length === 0) errors.name = '가구 이름을 입력해 주세요.';
    else if (name.length > FURNITURE_NAME_MAX) errors.name = `가구 이름은 ${FURNITURE_NAME_MAX}자 이하로 입력해 주세요.`;

    const width = parseInteger(input.widthText);
    const depth = parseInteger(input.depthText);
    const widthError = validateSize(width, '가로');
    const depthError = validateSize(depth, '세로');
    if (widthError) errors.width = widthError;
    if (depthError) errors.depth = depthError;

    // 가격은 '350,000'처럼 쉼표를 넣어 입력해도 받아 줌
    const price = parseInteger(input.priceText.replace(/,/g, ''));
    if (price === null) errors.price = '가격을 숫자로 입력해 주세요.';
    else if (price < 0 || price > PRICE_MAX) {
        errors.price = `가격은 0~${PRICE_MAX.toLocaleString('ko-KR')}원 사이의 정수로 입력해 주세요.`;
    }

    if (!/^#[0-9a-fA-F]{6}$/.test(input.color)) errors.color = '색을 올바르게 골라 주세요.';

    if (Object.keys(errors).length > 0 || width === null || depth === null || price === null) {
        return { errors, value: null };
    }
    return { errors, value: { name, width, depth, price, color: input.color } };
};
