// src/hooks/useSpaceKey.ts
// 주요 기능: 스페이스 키를 누르고 있는 동안 true를 돌려주는 훅 (캔버스에서 '스페이스 + 드래그'로 화면을 이동하기 위함)
// 적용 개념: Custom Hooks, window 키보드 이벤트, useEffect 정리
// 상호작용 연계: RoomCanvas가 사용. 입력칸·버튼에 포커스가 있을 때의 스페이스는 원래 용도(입력, 클릭)를 방해하지 않도록 무시함.
//               단, 캔버스 안의 SVG 요소(가구·구역)는 예외: 가구를 클릭하면 그 가구에 포커스가 가는데, 이때 스페이스가 무시되어
//               '스페이스+끌기'가 안 되는 문제가 있었음. 가구는 Enter로도 선택할 수 있으므로 스페이스는 화면 이동에 양보함.

import { useEffect, useState } from 'react';

// 스페이스가 원래 동작을 해야 하는 요소인지 (입력창, 버튼, 가구 등)
const isInteractiveTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    if (target instanceof SVGElement) return false;
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return true;
    return target instanceof HTMLElement && target.isContentEditable;
};

export const useSpaceKey = (): boolean => {
    const [isDown, setIsDown] = useState(false);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.code !== 'Space' || isInteractiveTarget(event.target)) return;
            event.preventDefault(); // 스페이스로 페이지가 스크롤되는 것을 막음
            setIsDown(true);
        };
        const handleKeyUp = (event: KeyboardEvent) => {
            if (event.code === 'Space') setIsDown(false);
        };
        const handleBlur = () => setIsDown(false); // 창을 벗어났을 때 눌린 상태로 남지 않게

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('blur', handleBlur);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            window.removeEventListener('blur', handleBlur);
        };
    }, []);

    return isDown;
};
