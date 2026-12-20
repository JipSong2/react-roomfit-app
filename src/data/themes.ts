// src/data/themes.ts
// 주요 기능: 색 테마 목록(청록·밝은 우드·모노톤·파스텔 라벤더·파스텔 핑크)과 각 팔레트(주 색상 10단계),
//           화면 스타일 목록(밝게·패널 색조·색조·다크)과 스타일별 바탕색, 둘을 조합해 CSS 변수로 바꾸기
// 적용 개념: 정적 데이터, 단일 출처(팔레트 값은 이 파일에만 있음 -> 화면 적용과 테스트가 같은 값을 씀), CSS 변수
// 상호작용 연계: SettingsContext가 선택한 테마의 변수를 <html>에 적용하면 Tailwind의 bg-brand-600, text-brand-700 같은 클래스가 모두 바뀜
//               (index.css의 @theme 변수 --color-brand-* 를 덮어씀). 헤더의 ThemePicker가 목록과 견본 색을 보여줌.
//
// [범위 - 요구사항_명세서.md FR-UI-06]
//   색 테마 = 주 색상(버튼, 선택 표시, 강조). 화면 스타일 = 바탕을 얼마나 칠할지(헤더·패널·페이지·캔버스 바탕, 글자색). 둘은 따로 고르고 자유롭게 조합함.
//   스타일은 Tailwind의 회색(slate) 변수와 bg-white를 바꿔서 적용하므로 컴포넌트를 고치지 않아도 모든 화면이 따라감.
//   가구 색(카테고리색·사용자 지정색), 방 바닥(흰색), PNG 내보내기는 테마·스타일과 무관함 (다크에서도 방 바닥은 흰색 '종이'로 유지). 모든 테마는 글자와 배경의 대비 4.5:1 이상을 목표로 함
//   (기본 청록은 3단계에서 정한 팔레트를 그대로 유지해서 흰 글씨 대비가 그보다 낮음 — themes.test.ts에 예외로 적어 둠)

import type { SurfaceId, ThemeId } from '../types/domain';
import { mixColors } from '../util/color';

// 팔레트의 단계 (Tailwind의 brand-50 ... brand-900)
export const BRAND_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

export interface Theme {
    id: ThemeId;
    name: string; // 목록에 보이는 이름
    palette: readonly string[]; // BRAND_STEPS와 같은 순서의 색 10개 (#rrggbb)
}

export const THEMES: readonly Theme[] = [
    {
        id: 'teal',
        name: '청록 (기본)',
        palette: ['#f0fdfa', '#ccfbf1', '#99f6e4', '#5eead4', '#2dd4bf', '#14b8a6', '#0d9488', '#0f766e', '#115e59', '#134e4a'],
    },
    {
        id: 'wood',
        name: '밝은 우드',
        palette: ['#fbf7f0', '#f5ead9', '#ead3b0', '#dcb888', '#cb9a63', '#b8803f', '#9a6530', '#7d4f27', '#623d21', '#4a2f1b'],
    },
    {
        id: 'mono',
        name: '모노톤',
        palette: ['#f8f8f8', '#efefef', '#dcdcdc', '#c2c2c2', '#9e9e9e', '#7a7a7a', '#4f4f4f', '#3d3d3d', '#2b2b2b', '#1a1a1a'],
    },
    {
        id: 'lavender',
        name: '파스텔 라벤더',
        palette: ['#faf7ff', '#f1e9ff', '#e3d3fd', '#d0b5fa', '#b98ff3', '#a06fe6', '#7c4fc4', '#633ea0', '#4d3280', '#3a2762'],
    },
    {
        id: 'pink',
        name: '파스텔 핑크',
        palette: ['#fff5f8', '#ffe6ee', '#fdcddd', '#f9a8c4', '#f080a8', '#dc5f8d', '#b8426f', '#96335a', '#752848', '#5a1f38'],
    },
];

// id로 테마 찾기. 없으면 첫 번째(기본) 테마
export const getTheme = (id: string): Theme => THEMES.find(theme => theme.id === id) ?? THEMES[0];

// ─────────────────────────────────────────────
// 화면 스타일
// ─────────────────────────────────────────────

export interface Surface {
    id: SurfaceId;
    name: string;
    description: string; // 선택 목록에 보이는 짧은 설명 (어디를 칠하는지)
}

export const SURFACES: readonly Surface[] = [
    { id: 'light', name: '밝게', description: '흰 바탕 (기본)' },
    { id: 'panels', name: '패널 색조', description: '헤더·양옆 패널만 칠함' },
    { id: 'tint', name: '색조', description: '바탕 전체를 테마 색조로' },
    { id: 'dark', name: '다크', description: '어두운 바탕, 밝은 글자' },
];

export const getSurface = (id: string): Surface => SURFACES.find(surface => surface.id === id) ?? SURFACES[0];

// Tailwind 회색(slate)의 단계. 글자·테두리·바탕이 모두 이 변수를 쓰므로, 이 값을 바꾸면 화면 전체의 회색이 한꺼번에 바뀜
export const SLATE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
export type SlateStep = (typeof SLATE_STEPS)[number];
type SlateScale = Record<SlateStep, string>;

// 기본(밝게) 회색 = Tailwind 기본값
const LIGHT_SLATE: SlateScale = {
    50: '#f8fafc', 100: '#f1f5f9', 200: '#e2e8f0', 300: '#cbd5e1', 400: '#94a3b8',
    500: '#64748b', 600: '#475569', 700: '#334155', 800: '#1e293b', 900: '#0f172a',
};

// 다크의 회색: 바탕(50~300)은 어둡게, 글자(400~900)는 반대로 밝게. 단계의 쓰임(50 = 가장 바탕, 900 = 가장 진한 글자)은 그대로라서 클래스를 바꾸지 않아도 뒤집힘
const DARK_SLATE: SlateScale = {
    50: '#15171b', 100: '#1c1f24', 200: '#2a2e35', 300: '#383d46', 400: '#7e8898',
    500: '#9aa4b2', 600: '#b3bbc7', 700: '#ccd2db', 800: '#e0e4ea', 900: '#f1f3f6',
};
const DARK_PANEL = '#1f2227';

export interface SurfaceTokens {
    slate: SlateScale; // 이 스타일에서 각 회색 단계의 실제 색 (밝게 = 기본값)
    overridesSlate: boolean; // true면 회색 변수를 덮어씀 (패널 색조·색조·다크. 밝게만 기본 Tailwind 회색 그대로)
    panel: string; // 카드·입력칸·모달 바탕 (bg-white 자리)
    chrome: string; // 헤더·양옆 패널 바탕 (패널 색조에서는 팔레트 색, 그 외에는 panel과 같음)
    canvasInk: string; // 캔버스 위, 방 바깥에 그려지는 글자(방 크기 표시) 색
    colorScheme: 'light' | 'dark'; // 브라우저 기본 컨트롤(스크롤바, 선택 상자)의 밝기
    brand: readonly string[]; // 이 스타일에서의 주 색상 10단계 (다크는 글자용 단계를 밝게 다시 배치)
}

// 사용 예시: getSurfaceTokens('wood', 'dark') -> 어두운 갈색 기운의 바탕과 밝은 글자색
export const getSurfaceTokens = (themeId: string, surfaceId: string): SurfaceTokens => {
    const { palette: p } = getTheme(themeId);

    switch (getSurface(surfaceId).id) {
        case 'panels':
            // 헤더·패널이 색을 띠므로 보조 글자(400·500)만 조금 진하게 해서 연한 색 바탕 위에서도 읽히게 함
            return {
                slate: { ...LIGHT_SLATE, 400: '#7a8696', 500: '#586577' },
                overridesSlate: true,
                panel: '#ffffff',
                chrome: p[0],
                canvasInk: '#475569',
                colorScheme: 'light',
                brand: p,
            };

        case 'tint':
            return {
                slate: {
                    ...LIGHT_SLATE,
                    50: p[1],
                    100: mixColors(p[1], p[2], 0.5),
                    200: p[2],
                    300: p[3],
                    400: '#66717f', // 연한 바탕 위에서도 읽히도록 보조 글자를 조금 진하게
                    500: '#4f5b6b',
                },
                overridesSlate: true,
                panel: p[0],
                chrome: p[0],
                canvasInk: '#3f4a5a',
                colorScheme: 'light',
                brand: p,
            };

        case 'dark': {
            // 바탕은 테마 색을 살짝 섞어서(갈색·보라 기운) 테마마다 어두운 느낌이 다르게
            const tint = (color: string): string => mixColors(color, p[7], 0.12);
            return {
                slate: { ...DARK_SLATE, 50: tint(DARK_SLATE[50]), 100: tint(DARK_SLATE[100]), 200: tint(DARK_SLATE[200]), 300: tint(DARK_SLATE[300]) },
                overridesSlate: true,
                panel: tint(DARK_PANEL),
                chrome: tint(DARK_PANEL),
                canvasInk: '#c5ccd6',
                colorScheme: 'dark',
                // 선택 바탕(50·100)은 어둡게, 글자(700~900)는 밝게. 버튼(600)은 그대로라 흰 글씨 대비가 유지됨
                brand: [mixColors(p[9], DARK_PANEL, 0.5), p[9], p[8], p[7], p[5], p[4], p[6], p[3], p[2], p[1]],
            };
        }

        default:
            return { slate: LIGHT_SLATE, overridesSlate: false, panel: '#ffffff', chrome: '#ffffff', canvasInk: '#475569', colorScheme: 'light', brand: p };
    }
};

// <html>에 넣을 모든 변수 이름 (스타일을 바꿀 때 이전 스타일이 남기지 않도록 지우는 데 사용)
export const THEME_VARIABLE_NAMES: readonly string[] = [
    ...BRAND_STEPS.map(step => `--color-brand-${step}`),
    ...SLATE_STEPS.map(step => `--color-slate-${step}`),
    '--surface-panel',
    '--surface-chrome',
    '--canvas-ink',
];

// 사용 예시: getThemeVariables('wood', 'dark') -> { '--color-brand-50': ..., '--color-slate-50': ..., '--surface-panel': ..., ... }
// 밝게는 회색 변수를 건드리지 않음(값이 없음) -> 호출하는 쪽이 THEME_VARIABLE_NAMES 중 값이 없는 것은 지움
export const getThemeVariables = (themeId: string, surfaceId: string = 'light'): Record<string, string> => {
    const tokens = getSurfaceTokens(themeId, surfaceId);
    const variables: Record<string, string> = {};

    BRAND_STEPS.forEach((step, index) => {
        variables[`--color-brand-${step}`] = tokens.brand[index];
    });
    if (tokens.overridesSlate) {
        SLATE_STEPS.forEach(step => {
            variables[`--color-slate-${step}`] = tokens.slate[step];
        });
    }
    variables['--surface-panel'] = tokens.panel;
    variables['--surface-chrome'] = tokens.chrome;
    variables['--canvas-ink'] = tokens.canvasInk;
    return variables;
};
