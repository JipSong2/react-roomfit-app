// src/hooks/useViewport.ts
// 주요 기능: 에디터 캔버스의 확대·축소·이동·화면 맞춤 상태를 관리하는 훅 (마우스 휠 확대, 영역 크기 감시 포함)
// 적용 개념: Custom Hooks, useState, useRef, useEffect(ResizeObserver, 휠 이벤트), useCallback
// 상호작용 연계: 계산은 domain/viewport.ts의 순수 함수가 하고, 이 훅은 그 결과를 상태로 들고 있으면서 화면과 연결함.
//               EditorScreen이 호출해서 도구 모음(확대·축소·맞춤 버튼)과 RoomCanvas(그리기, 이동)에 나눠 줌. (FR-PLC-16)
//
// 동작: 캔버스 영역 크기가 처음 정해지면 방 전체가 보이도록 자동으로 '화면 맞춤' / 마우스 휠은 커서 위치 기준 확대·축소
//       (휠 이벤트는 페이지가 같이 스크롤되지 않도록 passive: false로 직접 등록해서 막음)
//       ※ 화면 위치(viewRef)는 화면이 다시 그려지기를 기다리지 않고 바꾸는 즉시 갱신함. 화면 이동 직후에 이어서 실행되는 드래그 계산(toWorld)이
//         한 박자 늦은 이전 위치를 쓰던 문제를 막기 위함 (가구를 끄는 도중 화면을 옮길 때 가구가 한 프레임 늦게 따라오던 현상)

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { Point, RoomSpec } from '../types/domain';
import { computeFit, getWheelZoomFactor, panBy as panViewBy, screenToWorld, zoomAt } from '../domain/viewport';
import type { ViewSize, ViewState } from '../domain/viewport';

const BUTTON_ZOOM_FACTOR = 1.25; // 확대·축소 버튼을 한 번 누를 때의 배율 변화

export interface UseViewportResult {
    view: ViewState;
    isReady: boolean; // 영역 크기를 알아내고 처음 화면 맞춤까지 끝났는지
    fit: () => void; // 방 전체가 보이게
    zoomIn: () => void;
    zoomOut: () => void;
    panBy: (dx: number, dy: number) => void;
    // 브라우저 화면 좌표(clientX, clientY)를 방의 cm 좌표로 바꿈 (드래그 등에서 사용). 영역을 알 수 없으면 null
    toWorld: (client: Point) => Point | null;
}

export const useViewport = (
    containerRef: RefObject<HTMLElement | null>,
    room: Pick<RoomSpec, 'width' | 'depth'>
): UseViewportResult => {
    const [size, setSize] = useState<ViewSize | null>(null);
    const [view, setView] = useState<ViewState>({ scale: 1, panX: 0, panY: 0 });
    const [isReady, setIsReady] = useState(false);

    const viewRef = useRef(view);
    const sizeRef = useRef(size);
    useEffect(() => {
        sizeRef.current = size;
    });

    // 화면 위치를 바꾸는 모든 경로는 여기를 거침: ref를 먼저(즉시) 바꾸고, 같은 값으로 화면 상태도 갱신
    const applyView = useCallback((update: (previous: ViewState) => ViewState) => {
        const next = update(viewRef.current);
        if (next === viewRef.current) return;
        viewRef.current = next;
        setView(next);
    }, []);

    // 영역 크기 감시
    useEffect(() => {
        const element = containerRef.current;
        if (!element) return;

        const measure = () => {
            const rect = element.getBoundingClientRect();
            setSize(previous =>
                previous && previous.width === rect.width && previous.height === rect.height
                    ? previous
                    : { width: rect.width, height: rect.height }
            );
        };

        measure();
        if (typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [containerRef]);

    // 처음으로 영역 크기를 알게 되면 한 번만 화면 맞춤
    const hasFitted = useRef(false);
    useEffect(() => {
        if (hasFitted.current || !size || size.width <= 0 || size.height <= 0) return;
        hasFitted.current = true;
        applyView(() => computeFit({ width: room.width, depth: room.depth }, size));
        setIsReady(true);
    }, [size, room.width, room.depth, applyView]);

    // 마우스 휠: 커서 위치 기준 확대·축소
    useEffect(() => {
        const element = containerRef.current;
        if (!element) return;

        const handleWheel = (event: WheelEvent) => {
            event.preventDefault(); // 페이지가 함께 스크롤되지 않도록
            const rect = element.getBoundingClientRect();
            const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
            const factor = getWheelZoomFactor(event.deltaY, event.deltaMode);
            applyView(previous => zoomAt(previous, factor, anchor));
        };

        element.addEventListener('wheel', handleWheel, { passive: false });
        return () => element.removeEventListener('wheel', handleWheel);
    }, [containerRef, applyView]);

    const fit = useCallback(() => {
        const currentSize = sizeRef.current;
        if (currentSize) applyView(() => computeFit({ width: room.width, depth: room.depth }, currentSize));
    }, [room.width, room.depth, applyView]);

    // 버튼으로 확대·축소할 때는 영역의 가운데를 기준으로
    const zoomFromCenter = useCallback(
        (factor: number) => {
            const currentSize = sizeRef.current;
            const anchor = currentSize ? { x: currentSize.width / 2, y: currentSize.height / 2 } : { x: 0, y: 0 };
            applyView(previous => zoomAt(previous, factor, anchor));
        },
        [applyView]
    );

    const zoomIn = useCallback(() => zoomFromCenter(BUTTON_ZOOM_FACTOR), [zoomFromCenter]);
    const zoomOut = useCallback(() => zoomFromCenter(1 / BUTTON_ZOOM_FACTOR), [zoomFromCenter]);

    const panBy = useCallback(
        (dx: number, dy: number) => {
            applyView(previous => panViewBy(previous, dx, dy));
        },
        [applyView]
    );

    const toWorld = useCallback(
        (client: Point): Point | null => {
            const rect = containerRef.current?.getBoundingClientRect();
            if (!rect) return null;
            return screenToWorld(viewRef.current, { x: client.x - rect.left, y: client.y - rect.top });
        },
        [containerRef]
    );

    return { view, isReady, fit, zoomIn, zoomOut, panBy, toWorld };
};
