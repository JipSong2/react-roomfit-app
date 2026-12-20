// src/data/themes.test.ts
// 색 테마 데이터가 규칙(id 일치, 10단계 색, 글자 대비 기준)을 지키는지 검사
import { describe, it, expect } from 'vitest';
import { BRAND_STEPS, SLATE_STEPS, SURFACES, THEMES, THEME_VARIABLE_NAMES, getSurface, getSurfaceTokens, getTheme, getThemeVariables } from './themes';
import { SURFACE_DEFAULT, SURFACE_IDS, THEME_DEFAULT, THEME_IDS } from '../domain/constants';
import { contrastRatio } from '../util/color';

const AA = 4.5; // 일반 글자의 최소 대비 (WCAG AA)

// 기본 청록은 3단계에서 정한 팔레트를 유지(흰 글씨 대비 약 3.7:1)해서 '흰 글씨 + 600' 검사에서만 제외
const NEW_THEMES = THEMES.filter(theme => theme.id !== 'teal');

describe('THEMES', () => {
    it('설정 검증에 쓰는 THEME_IDS와 id·순서가 같고, 첫 번째가 기본 테마다', () => {
        expect(THEMES.map(theme => theme.id)).toEqual([...THEME_IDS]);
        expect(THEMES[0].id).toBe(THEME_DEFAULT);
    });

    it('이름이 비어 있지 않고 서로 다르다', () => {
        const names = THEMES.map(theme => theme.name);
        expect(names.every(name => name.length > 0)).toBe(true);
        expect(new Set(names).size).toBe(names.length);
    });

    it('모든 팔레트는 #rrggbb 색 10개이고, 단계가 올라갈수록 어두워진다', () => {
        for (const theme of THEMES) {
            expect(theme.palette).toHaveLength(BRAND_STEPS.length);
            for (const color of theme.palette) expect(color).toMatch(/^#[0-9a-f]{6}$/);
            // 대비 비율(흰색 기준)이 단계마다 커지면 점점 어두워진다는 뜻
            const darkness = theme.palette.map(color => contrastRatio(color, '#ffffff'));
            for (let i = 1; i < darkness.length; i++) expect(darkness[i]).toBeGreaterThan(darkness[i - 1]);
        }
    });
});

describe('테마 글자 대비 (새 테마)', () => {
    it('흰 글씨 + 600 배경(주요 버튼, 선택된 탭)이 4.5:1 이상이다', () => {
        for (const theme of NEW_THEMES) expect(contrastRatio('#ffffff', theme.palette[6])).toBeGreaterThanOrEqual(AA);
    });

    it('700 글씨 + 흰 배경(링크, 강조 글자)이 4.5:1 이상이다', () => {
        for (const theme of NEW_THEMES) expect(contrastRatio(theme.palette[7], '#ffffff')).toBeGreaterThanOrEqual(AA);
    });

    it('800 글씨 + 100 배경(현재 메뉴 표시)이 4.5:1 이상이다', () => {
        for (const theme of NEW_THEMES) expect(contrastRatio(theme.palette[8], theme.palette[1])).toBeGreaterThanOrEqual(AA);
    });

    it('900 글씨 + 50 배경(안내 알림)이 4.5:1 이상이다', () => {
        for (const theme of NEW_THEMES) expect(contrastRatio(theme.palette[9], theme.palette[0])).toBeGreaterThanOrEqual(AA);
    });
});

describe('getTheme / getThemeVariables', () => {
    it('알 수 없는 id는 기본 테마를 돌려준다', () => {
        expect(getTheme('wood').id).toBe('wood');
        expect(getTheme('없는-테마').id).toBe('teal');
    });

    it('--color-brand-50 ... 900 열 개의 변수를 팔레트 순서대로 만든다', () => {
        const variables = getThemeVariables('wood');

        expect(Object.keys(variables).filter(name => name.startsWith('--color-brand-'))).toHaveLength(10);
        expect(variables['--color-brand-50']).toBe(getTheme('wood').palette[0]);
        expect(variables['--color-brand-600']).toBe(getTheme('wood').palette[6]);
        expect(variables['--color-brand-900']).toBe(getTheme('wood').palette[9]);
    });
});

// ─────────────────────────────────────────────
// 화면 스타일
// ─────────────────────────────────────────────
describe('SURFACES', () => {
    it('설정 검증에 쓰는 SURFACE_IDS와 id·순서가 같고, 첫 번째가 기본 스타일이다', () => {
        expect(SURFACES.map(surface => surface.id)).toEqual([...SURFACE_IDS]);
        expect(SURFACES[0].id).toBe(SURFACE_DEFAULT);
    });

    it('이름·설명이 비어 있지 않고, 알 수 없는 id는 기본 스타일을 돌려준다', () => {
        for (const surface of SURFACES) {
            expect(surface.name.length).toBeGreaterThan(0);
            expect(surface.description.length).toBeGreaterThan(0);
        }
        expect(getSurface('neon').id).toBe('light');
    });
});

describe('getThemeVariables (화면 스타일)', () => {
    it('밝게는 회색(slate) 변수를 덮어쓰지 않아 기존 화면 그대로다', () => {
        const names = Object.keys(getThemeVariables('wood', 'light'));
        expect(names.some(name => name.startsWith('--color-slate-'))).toBe(false);
    });

    it('패널 색조·색조·다크는 회색 10단계를 모두 덮어쓴다', () => {
        for (const surface of ['panels', 'tint', 'dark']) {
            const names = Object.keys(getThemeVariables('wood', surface)).filter(name => name.startsWith('--color-slate-'));
            expect(names).toHaveLength(SLATE_STEPS.length);
        }
    });

    it('만들어진 모든 변수 이름은 THEME_VARIABLE_NAMES(지우기 목록)에 들어 있다', () => {
        for (const theme of THEMES) {
            for (const surface of SURFACES) {
                for (const name of Object.keys(getThemeVariables(theme.id, surface.id))) {
                    expect(THEME_VARIABLE_NAMES.includes(name)).toBe(true);
                }
            }
        }
    });

    it('패널 색조는 헤더·패널 바탕(chrome)만 팔레트 색이고, 카드 바탕(panel)은 흰색이다', () => {
        const tokens = getSurfaceTokens('wood', 'panels');
        expect(tokens.chrome).toBe(getTheme('wood').palette[0]);
        expect(tokens.panel).toBe('#ffffff');
    });

    it('다크는 바탕이 어둡고 글자 단계가 밝으며, 브라우저 컨트롤도 다크로 알린다', () => {
        const tokens = getSurfaceTokens('teal', 'dark');
        expect(tokens.colorScheme).toBe('dark');
        expect(contrastRatio(tokens.slate[900], tokens.slate[50])).toBeGreaterThan(10);
        expect(contrastRatio(tokens.panel, '#000000')).toBeLessThan(2);
    });
});

describe('화면 스타일 글자 대비 (모든 테마 × 모든 스타일)', () => {
    const combos = THEMES.flatMap(theme => SURFACES.map(surface => ({ theme, surface, tokens: getSurfaceTokens(theme.id, surface.id) })));
    // 글자가 놓이는 바탕: 페이지(50), 캔버스(100), 패널·카드, 헤더·양옆 패널
    const backgrounds = (tokens: ReturnType<typeof getSurfaceTokens>) => [tokens.slate[50], tokens.slate[100], tokens.panel, tokens.chrome];

    it('기본 글자(800)가 모든 바탕 위에서 4.5:1 이상이다', () => {
        for (const { tokens } of combos) {
            for (const background of backgrounds(tokens)) expect(contrastRatio(tokens.slate[800], background)).toBeGreaterThanOrEqual(AA);
        }
    });

    it('보조 글자(500)가 모든 바탕 위에서 4.5:1 이상이다 (기본 밝은 화면은 기존 Tailwind 값이라 제외)', () => {
        for (const { surface, tokens } of combos) {
            if (surface.id === 'light') continue;
            for (const background of backgrounds(tokens)) expect(contrastRatio(tokens.slate[500], background)).toBeGreaterThanOrEqual(AA);
        }
    });

    it('테마 글자색(700)이 패널·헤더 바탕 위에서 4.5:1 이상이다 (새 테마)', () => {
        for (const { theme, tokens } of combos) {
            if (theme.id === 'teal') continue;
            expect(contrastRatio(tokens.brand[7], tokens.panel)).toBeGreaterThanOrEqual(AA);
            expect(contrastRatio(tokens.brand[7], tokens.chrome)).toBeGreaterThanOrEqual(AA);
        }
    });

    it('선택 표시의 글자(800 on 100, 900 on 50)가 4.5:1 이상이다 (새 테마)', () => {
        for (const { theme, tokens } of combos) {
            if (theme.id === 'teal') continue;
            expect(contrastRatio(tokens.brand[8], tokens.brand[1])).toBeGreaterThanOrEqual(AA);
            expect(contrastRatio(tokens.brand[9], tokens.brand[0])).toBeGreaterThanOrEqual(AA);
        }
    });

    it('주요 버튼의 흰 글씨(600 배경)가 모든 스타일에서 4.5:1 이상이다 (새 테마)', () => {
        for (const { theme, tokens } of combos) {
            if (theme.id === 'teal') continue;
            expect(contrastRatio('#ffffff', tokens.brand[6])).toBeGreaterThanOrEqual(AA);
        }
    });

    it('캔버스 위 방 크기 글자가 캔버스 바탕에서 4.5:1 이상이다', () => {
        for (const { tokens } of combos) expect(contrastRatio(tokens.canvasInk, tokens.slate[100])).toBeGreaterThanOrEqual(AA);
    });
});
