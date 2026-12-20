// src/util/color.ts
// 주요 기능: 색의 밝기와 두 색의 '대비 비율' 계산, 두 색 섞기 (WCAG 2.x 기준, 글자와 배경의 읽기 쉬움을 숫자로 확인)
// 적용 개념: 순수 함수, 16진수 색 파싱, 감마 보정(sRGB -> 선형), 접근성 기준(일반 글자 4.5:1 이상)
// 상호작용 연계: data/themes.test.ts가 색 테마의 글자·배경 조합이 접근성 기준을 만족하는지 검사할 때 사용. (NFR-05 색 대비)

const parseHex = (hex: string): [number, number, number] => {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`올바른 색이 아니에요: ${hex}`);
    return [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255) as [number, number, number];
};

// 상대 밝기 (0 = 검정, 1 = 흰색)
export const relativeLuminance = (hex: string): number => {
    const [r, g, b] = parseHex(hex).map(channel =>
        channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// 대비 비율 (1 ~ 21). 사용 예시: contrastRatio('#ffffff', '#000000') -> 21
// 두 색을 섞음 (ratio 0 = a, 1 = b). 화면 스타일의 바탕색을 테마 색에서 만들 때 사용. 사용 예시: mixColors('#000000', '#ffffff', 0.5) -> '#808080'
export const mixColors = (a: string, b: string, ratio: number): string => {
    const [ar, ag, ab] = parseHex(a);
    const [br, bg, bb] = parseHex(b);
    const toHex = (from: number, to: number): string =>
        Math.round((from + (to - from) * ratio) * 255)
            .toString(16)
            .padStart(2, '0');
    return `#${toHex(ar, br)}${toHex(ag, bg)}${toHex(ab, bb)}`;
};

export const contrastRatio = (colorA: string, colorB: string): number => {
    const a = relativeLuminance(colorA);
    const b = relativeLuminance(colorB);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
