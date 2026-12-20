// src/hooks/useItemDrag.ts
// 주요 기능: 가구를 포인터(마우스·터치·펜)로 끌어 옮기는 훅 - 3px 이상 움직이면 드래그로 인정, 드래그 중에는 '고스트' 미리보기만 갱신하고,
//           놓을 때 한 번만 MOVE_ITEM을 보냄 (되돌리기 1단계)
// 적용 개념: Custom Hooks, 포인터 이벤트와 window 리스너(등록·정리), useRef(진행 중인 드래그 정보), 상태는 고스트 하나만 (렌더링 최소화)
// 상호작용 연계: RoomCanvas가 호출해서 startDrag를 가구(ItemShape)의 onDragStart로 넘기고, drag 상태로 고스트·가이드선·벽 거리를 그림.
//               위치 계산은 domain/drag.ts의 computeDragPreview(순수 함수)가 하고, 이 훅에는 규칙 로직을 넣지 않음. (FR-PLC-01·06·07, NFR-01)
//
// [동작 순서 - 프로젝트_설계서.md 9.2]
//   pointerdown(가구 위, 잠금 아님) -> 기록만 해 둠 (아직 드래그 아님, 선택은 ItemShape가 함)
//   pointermove: 시작점에서 3px 미만이면 무시(클릭과 구분) -> 이후 매번 고스트 위치 계산
//   pointerup  : 드래그했고 유효한 위치면 MOVE_ITEM 한 번 / 무효면 아무것도 바꾸지 않고(원위치) 이유를 토스트로 안내
//   Esc·pointercancel: 취소(원위치). Esc는 문서 단계(capture)에서 먼저 처리해서 '선택 해제' 단축키와 겹치지 않게 함

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { PlacedItem, Point } from '../types/domain';
import { DRAG_START_PX } from '../domain/constants';
import { computeDragPreview, getGrabOffset } from '../domain/drag';
import type { DragPreview } from '../domain/drag';
import { getFailureMessage } from '../domain/messages';
import { buildSnapTargets } from '../domain/snap';
import type { SnapTargets } from '../domain/snap';
import { useEditor } from '../state/EditorContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';

// 화면에 그릴 드래그 상태 (드래그가 시작된 뒤에만 존재)
export interface DragState extends DragPreview {
    itemId: string;
}

// 진행 중인 드래그 한 번의 정보 (화면을 다시 그릴 필요가 없으므로 ref에 보관)
interface DragSession {
    pointerId: number;
    item: PlacedItem; // 누른 시점의 가구
    startX: number; // 누른 위치 (브라우저 화면 px)
    startY: number;
    grabOffset: Point; // 가구 왼쪽 위에서 얼마나 떨어진 곳을 잡았는지 (cm)
    targets: SnapTargets; // 붙을 수 있는 선들 (드래그 시작 때 한 번만 계산)
    started: boolean; // 3px 이상 움직여서 드래그로 확정되었는지
    last: DragPreview | null; // 가장 최근에 계산한 위치
}

export interface UseItemDragResult {
    drag: DragState | null;
    startDrag: (event: ReactPointerEvent<SVGGElement>, item: PlacedItem) => void;
}

// toWorld: 브라우저 화면 좌표 -> cm 좌표 (useViewport가 제공), scale: 현재 화면 배율
export const useItemDrag = (toWorld: (client: Point) => Point | null, scale: number): UseItemDragResult => {
    const { dispatch, doc } = useEditor();
    const { settings } = useSettings();
    const { showToast } = useToast();

    const [drag, setDrag] = useState<DragState | null>(null);
    const cleanup = useRef<(() => void) | null>(null);

    // startDrag는 ItemShape(memo)에 넘기므로 항상 같은 함수여야 함 -> 최신 값은 ref로 읽음
    const latest = useRef({ doc, settings, scale, toWorld, dispatch, showToast });
    useEffect(() => {
        latest.current = { doc, settings, scale, toWorld, dispatch, showToast };
    });

    // 리스너를 걷어내고 고스트를 지움
    const endSession = useCallback(() => {
        cleanup.current?.();
        cleanup.current = null;
        setDrag(null);
    }, []);

    const startDrag = useCallback(
        (event: ReactPointerEvent<SVGGElement>, item: PlacedItem) => {
            if (item.locked) return; // 잠금 가구는 선택만 되고 드래그되지 않음 (FR-PLC-11)

            const { toWorld: toWorldNow, doc: docNow } = latest.current;
            const pointer = toWorldNow({ x: event.clientX, y: event.clientY });
            if (!pointer) return;

            cleanup.current?.(); // 혹시 남은 이전 드래그가 있으면 정리

            const session: DragSession = {
                pointerId: event.pointerId,
                item,
                startX: event.clientX,
                startY: event.clientY,
                grabOffset: getGrabOffset(item, pointer),
                targets: buildSnapTargets(docNow.room, docNow.items, item.id),
                started: false,
                last: null,
            };

            // 영역 밖으로 나가도 계속 이벤트를 받도록 포인터를 붙잡음
            event.currentTarget.setPointerCapture?.(event.pointerId);

            const handleMove = (e: PointerEvent) => {
                if (e.pointerId !== session.pointerId) return;

                if (!session.started) {
                    // 클릭과 구분: 3px 이상 움직여야 드래그
                    if (Math.hypot(e.clientX - session.startX, e.clientY - session.startY) < DRAG_START_PX) return;
                    session.started = true;
                }

                const current = latest.current;
                const world = current.toWorld({ x: e.clientX, y: e.clientY });
                if (!world) return;

                const preview = computeDragPreview(session.item, world, session.grabOffset, current.doc, session.targets, {
                    scale: current.scale,
                    grid: current.settings.gridEnabled ? current.settings.gridSize : null,
                    edgeSnap: current.settings.edgeSnapEnabled,
                });
                session.last = preview;
                setDrag({ itemId: session.item.id, ...preview });
            };

            const handleUp = (e: PointerEvent) => {
                if (e.pointerId !== session.pointerId) return;

                const { started, last, item: dragged } = session;
                endSession();
                if (!started || !last) return; // 드래그 없이 눌렀다 뗌 = 단순 클릭

                if (last.valid) {
                    // 같은 자리면 보내지 않음 (기록에 쌓이지 않게)
                    if (last.rect.x !== dragged.x || last.rect.y !== dragged.y) {
                        latest.current.dispatch({ type: 'MOVE_ITEM', id: dragged.id, x: last.rect.x, y: last.rect.y });
                    }
                } else if (last.reason) {
                    // 놓을 수 없는 위치: 아무것도 바꾸지 않아서 원위치로 돌아가고, 이유를 알려 줌
                    latest.current.showToast(getFailureMessage(last.reason), 'error');
                }
            };

            const handleCancel = (e: PointerEvent) => {
                if (e.pointerId === session.pointerId) endSession();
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

    // 화면을 떠날 때 남은 리스너 정리
    useEffect(
        () => () => {
            cleanup.current?.();
            cleanup.current = null;
        },
        []
    );

    return { drag, startDrag };
};
