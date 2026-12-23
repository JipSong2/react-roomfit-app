// src/hooks/useCatalogDrag.ts
// 주요 기능: 카탈로그 카드를 끌어서 캔버스에 놓으면 그 자리(놓은 위치가 가구의 중심)에 가구를 추가 (FR-PLC-17, 클릭 추가는 그대로 동작)
// 적용 개념: Custom Hooks, 포인터 이벤트와 window 리스너(등록·정리), useRef(최신 값), 드래그 뒤 이어지는 click 막기, 미리보기 상태 하나만 갱신
// 상호작용 연계: RoomCanvas가 호출해서 startDrag를 EditorScreen의 ref로 노출하면, 카탈로그의 FurnitureCard가 눌렸을 때 그것을 호출함.
//               위치 계산은 domain/drag.ts의 computeCatalogDropPreview(순수 함수), 추가는 commands.addItem으로 먼저 확인한 뒤 ADD_ITEM을 한 번만 보냄(되돌리기 1단계).
//
// 동작: 카드를 3px 이상 끌면 드래그 시작(그 전에 떼면 평소처럼 '클릭 추가') -> 캔버스 위에서는 고스트(유효 = 반투명, 무효 = 빨강)와 가이드선·벽 거리 표시
//       -> 캔버스 위에서 놓으면 추가 / 놓을 수 없는 위치면 추가하지 않고 이유 안내(가장 가까운 빈자리로 보내지 않음) / 캔버스 밖에서 놓거나 Esc면 취소
//       방 설정 모드에서는 가구를 놓지 않고 안내만 함.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { FurnitureType, Point } from '../types/domain';
import { addItem } from '../domain/commands';
import { DRAG_START_PX } from '../domain/constants';
import { computeCatalogDropPreview } from '../domain/drag';
import type { DragPreview } from '../domain/drag';
import { createItemFromType } from '../domain/furniture';
import { getFailureMessage } from '../domain/messages';
import { buildSnapTargets } from '../domain/snap';
import { useEditor } from '../state/EditorContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { createId } from '../util/id';

export type StartCatalogDrag = (event: ReactPointerEvent<HTMLElement>, type: FurnitureType) => void;

// 화면에 그릴 드래그 상태 (드래그가 시작된 뒤에만 존재)
export interface CatalogDragState {
    type: FurnitureType;
    client: Point; // 지금 포인터 위치 (브라우저 화면 px) - 따라다니는 이름표용
    preview: DragPreview | null; // 캔버스 위에 있을 때만 있음
}

// 드래그 직후에 이어서 발생하는 click(카드를 누른 것으로 인식되는 것)을 한 번 막음 -> 끌어서 놓았는데 클릭 추가까지 되는 일 방지
const swallowNextClick = () => {
    const block = (event: MouseEvent) => {
        event.stopPropagation();
        event.preventDefault();
    };
    window.addEventListener('click', block, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', block, true), 0);
};

export const useCatalogDrag = (
    containerRef: RefObject<HTMLElement | null>, // 캔버스 영역 (이 위에서 놓아야 추가됨)
    toWorld: (client: Point) => Point | null,
    scale: number
): { drag: CatalogDragState | null; startDrag: StartCatalogDrag } => {
    const { state, dispatch, doc } = useEditor();
    const { settings } = useSettings();
    const { showToast } = useToast();

    const [drag, setDrag] = useState<CatalogDragState | null>(null);
    const cleanup = useRef<(() => void) | null>(null);

    // startDrag는 항상 같은 함수여야 하므로 최신 값은 ref로 읽음
    const latest = useRef({ doc, settings, scale, toWorld, dispatch, showToast, mode: state.mode, containerRef });
    useEffect(() => {
        latest.current = { doc, settings, scale, toWorld, dispatch, showToast, mode: state.mode, containerRef };
    });

    const endSession = useCallback(() => {
        cleanup.current?.();
        cleanup.current = null;
        setDrag(null);
    }, []);

    const startDrag = useCallback<StartCatalogDrag>(
        (event, type) => {
            if (event.button !== 0) return;
            cleanup.current?.();

            const pointerId = event.pointerId;
            const startX = event.clientX;
            const startY = event.clientY;
            const ghostItem = createItemFromType(type, '__new__', 0, 0); // 아직 방에 없는 임시 가구 (판정용)
            const targets = buildSnapTargets(latest.current.doc.room, latest.current.doc.items);
            let started = false;
            let last: DragPreview | null = null; // 캔버스 밖이면 null

            const isOverCanvas = (x: number, y: number): boolean => {
                const rect = latest.current.containerRef.current?.getBoundingClientRect();
                return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
            };

            const handleMove = (e: PointerEvent) => {
                if (e.pointerId !== pointerId) return;
                if (!started) {
                    if (Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_START_PX) return;
                    started = true;
                    // 누른 카드(버튼)에 남은 포커스를 해제: 끄는 도중 스페이스를 누르면 브라우저가 '버튼 누름'으로 처리해 가구가 추가되고,
                    // useSpaceKey도 버튼 위의 스페이스는 무시해서 화면 이동이 되지 않음
                    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
                }

                const current = latest.current;
                let preview: DragPreview | null = null;
                if (isOverCanvas(e.clientX, e.clientY)) {
                    const world = current.toWorld({ x: e.clientX, y: e.clientY });
                    if (world) {
                        preview = computeCatalogDropPreview(ghostItem, world, current.doc, targets, {
                            scale: current.scale,
                            grid: current.settings.gridEnabled ? current.settings.gridSize : null,
                            edgeSnap: current.settings.edgeSnapEnabled,
                        });
                    }
                }
                last = preview;
                setDrag({ type, client: { x: e.clientX, y: e.clientY }, preview });
            };

            const handleUp = (e: PointerEvent) => {
                if (e.pointerId !== pointerId) return;
                const result = last;
                const wasStarted = started;
                endSession();
                if (!wasStarted) return; // 끌지 않고 뗌 = 평소의 클릭 추가 (카드의 onClick이 처리)

                swallowNextClick();
                if (!result) return; // 캔버스 밖에서 놓음 = 취소

                const { dispatch: send, showToast: notify, doc: docNow, mode } = latest.current;
                if (mode === 'room') {
                    notify('가구는 "배치" 모드에서 놓을 수 있어요.', 'info');
                    return;
                }
                if (!result.valid) {
                    if (result.reason) notify(getFailureMessage(result.reason), 'error');
                    return;
                }

                const item = createItemFromType(type, createId(), result.rect.x, result.rect.y);
                // 가구 수 한도 등 reducer가 거부할 이유를 먼저 확인해서 안내
                const check = addItem(docNow, item);
                if (!check.ok) {
                    notify(getFailureMessage(check.code, check.count), 'error');
                    return;
                }
                send({ type: 'ADD_ITEM', item });
            };

            const handleCancel = (e: PointerEvent) => {
                if (e.pointerId === pointerId) endSession();
            };

            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key !== 'Escape') return;
                e.preventDefault();
                e.stopPropagation(); // 같은 Esc가 '선택 해제'까지 하지 않도록
                endSession();
            };

            window.addEventListener('pointermove', handleMove);
            window.addEventListener('pointerup', handleUp);
            window.addEventListener('pointercancel', handleCancel);
            document.addEventListener('keydown', handleKeyDown, true);

            cleanup.current = () => {
                window.removeEventListener('pointermove', handleMove);
                window.removeEventListener('pointerup', handleUp);
                window.removeEventListener('pointercancel', handleCancel);
                document.removeEventListener('keydown', handleKeyDown, true);
            };
        },
        [endSession]
    );

    useEffect(
        () => () => {
            cleanup.current?.();
            cleanup.current = null;
        },
        []
    );

    return { drag, startDrag };
};