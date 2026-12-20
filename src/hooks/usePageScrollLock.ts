// src/hooks/usePageScrollLock.ts
// 주요 기능: 화면이 충분히 넓을 때(기본 1024px 이상) 페이지 자체의 스크롤을 잠그는 훅 - 에디터에서 도구 모음 등 목록 밖에서 휠을 돌려도 화면 전체가 내려가지 않게 함
// 적용 개념: Custom Hooks, matchMedia(화면 너비 변화 감지), useEffect 정리(떠날 때 원래대로)
// 상호작용 연계: EditorScreen이 호출. 넓은 화면의 에디터는 화면 높이에 딱 맞는 고정 레이아웃이라 페이지 스크롤이 필요 없지만,
//               아주 조금 넘치거나 목록 끝에서 남은 스크롤이 페이지로 넘어가서 어색한 빈 공간이 보였음.
//               좁은 화면(1024px 미만)은 세 영역이 세로로 쌓이는 구조라 페이지 스크롤이 꼭 필요하므로 잠그지 않음. (NFR-04)

import { useEffect } from 'react';

export const EDITOR_WIDE_MIN_PX = 1024; // EditorScreen의 lg 구간(가로 3단 배치)과 같은 기준

export const usePageScrollLock = (minWidth: number = EDITOR_WIDE_MIN_PX): void => {
    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return;

        const query = window.matchMedia(`(min-width: ${minWidth}px)`);
        const root = document.documentElement;
        const apply = () => {
            root.style.overflow = query.matches ? 'hidden' : '';
        };

        apply();
        query.addEventListener('change', apply);
        return () => {
            query.removeEventListener('change', apply);
            root.style.overflow = ''; // 에디터를 떠나면 다른 화면은 평소처럼 스크롤
        };
    }, [minWidth]);
};
