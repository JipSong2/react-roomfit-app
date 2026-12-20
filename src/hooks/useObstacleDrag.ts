// src/hooks/useObstacleDrag.ts
// 주요 기능: 방 설정 모드에서 배치 불가 구역을 끌어 옮기기 (가장자리 자석·격자 스냅 적용, 가구와 겹치면 무효)
// 적용 개념: Custom Hooks, 포인터 이벤트와 window 리스너, useRef(최신 값), 미리보기 상태 하나만 갱신 (useItemDrag와 같은 구조)
// 상호작용 연계: RoomCanvas가 구역(ObstacleShape)을 눌렀을 때 startDrag를 호출함. 위치 계산은 domain/roomDraw.ts의 computeObstacleMovePreview,
//               놓을 때 UPDATE_OBSTACLE을 한 번만 보냄(되돌리기 1단계). 무효한 곳에서 놓으면 원위치 + 이유 안내. Esc로 취소. (설계서 9.5)

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Obstacle, Point } from '../types/domain';
import { DRAG_START_PX } from '../domain/constants';
import { getGrabOffset } from '../domain/drag';
import { getFailureMessage } from '../domain/messages';
import { buildObstacleMoveTargets, computeObstacleMovePreview } from '../domain/roomDraw';
import type { AreaPreview } from '../domain/roomDraw';
import { useEditor } from '../state/EditorContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';

export interface ObstacleDragState extends AreaPreview {
    obstacleId: string;
}

export interface UseObstacleDragResult {
    drag: ObstacleDragState | null;
    startDrag: (event: ReactPointerEvent<SVGGElement>, obstacle: Obstacle) => void;
}

export const useObstacleDrag = (toWorld: (client: Point) => Point | null, scale: number): UseObstacleDragResult => {
    const { dispatch, doc } = useEditor();
    const { settings } = useSettings();
    const { showToast } = useToast();

    const [drag, setDrag] = useState<ObstacleDragState | null>(null);
    const cleanup = useRef<(() => void) | null>(null);

    const latest = useRef({ doc, settings, scale, toWorld, dispatch, showToast });
    useEffect(() => {
        latest.current = { doc, settings, scale, toWorld, dispatch, showToast };
    });

    const endSession = useCallback(() => {
        cleanup.current?.();
        cleanup.current = null;
        setDrag(null);
    }, []);

    const startDrag = useCallback(
        (event: ReactPointerEvent<SVGGElement>, obstacle: Obstacle) => {
            const { toWorld: toWorldNow, doc: docNow } = latest.current;
            const pointer = toWorldNow({ x: event.clientX, y: event.clientY });
            if (!pointer) return;

            cleanup.current?.();

            const pointerId = event.pointerId;
            const startX = event.clientX;
            const startY = event.clientY;
            const grabOffset = getGrabOffset(obstacle, pointer);
            const targets = buildObstacleMoveTargets(docNow, obstacle.id);
            let started = false;
            let last: AreaPreview | null = null;

            event.currentTarget.setPointerCapture?.(pointerId);

            const handleMove = (e: PointerEvent) => {
                if (e.pointerId !== pointerId) return;
                if (!started) {
                    if (Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_START_PX) return;
                    started = true;
                }

                const current = latest.current;
                const world = current.toWorld({ x: e.clientX, y: e.clientY });
                if (!world) return;

                last = computeObstacleMovePreview(obstacle, world, grabOffset, current.doc, targets, {
                    scale: current.scale,
                    grid: current.settings.gridEnabled ? current.settings.gridSize : null,
                    edgeSnap: current.settings.edgeSnapEnabled,
                });
                setDrag({ obstacleId: obstacle.id, ...last });
            };

            const handleUp = (e: PointerEvent) => {
                if (e.pointerId !== pointerId) return;
                const result = last;
                endSession();
                if (!started || !result) return;

                const { dispatch: send, showToast: notify } = latest.current;
                if (result.valid) {
                    if (result.rect.x !== obstacle.x || result.rect.y !== obstacle.y) {
                        send({ type: 'UPDATE_OBSTACLE', id: obstacle.id, patch: { x: result.rect.x, y: result.rect.y } });
                    }
                } else if (result.code) {
                    notify(getFailureMessage(result.code, result.count), 'error');
                }
            };

            const handleCancel = (e: PointerEvent) => {
                if (e.pointerId === pointerId) endSession();
            };

            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key !== 'Escape') return;
                e.preventDefault();
                e.stopPropagation();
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
