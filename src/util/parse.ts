// src/util/parse.ts
// 주요 기능: 입력칸의 문자열을 정수로 바꾸기 (올바르지 않으면 null)
// 적용 개념: 입력값 검증, 정규식
// 상호작용 연계: 방 만들기, 방 설정, 사용자 지정 가구 등록 등 숫자를 직접 입력하는 모든 폼에서 사용.
//
// 허용: 앞뒤 공백이 있는 정수 ('360', ' 360 ', '-5', '+5'). 불허: 빈 문자열, 소수('10.5'), 문자 섞임('10cm'), 지수 표기('1e3')

export const parseInteger = (text: string): number | null => {
    const trimmed = text.trim();
    if (!/^[+-]?\d+$/.test(trimmed)) return null;

    const value = Number(trimmed);
    return Number.isSafeInteger(value) ? value : null;
};
