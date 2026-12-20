// src/hooks/useRoomDraw.ts
// 주요 기능: 방 설정 모드의 '구역 그리기' - 빈 바닥을 끌어서 배치 불가 구역을 사각형으로 그림 (FR-ROOM-03)
// 적용 개념: Custom Hooks, 포인터 이벤트와 window 리스너(등록·정리), useRef(진행 중인 그리기 정보), 미리보기 상태 하나만 갱신
// 상호작용 연계: RoomCanvas가 그리기 도구가 켜져 있을 때 빈 곳을 눌렀다면 startDraw를 호출함. 위치 계산은 domain/roomDraw.ts(순수 함수),
//               놓을 때 ADD_OBSTACLE을 한 번만 보냄(되돌리기 1단계). 성공하면 onDrawn으로 알려서 도구를 '선택'으로 되돌림.
//
// 동작: 누른 점 = 시작점, 3px 이상 움직이면 그리기 시작 -> 미리보기(유효 = 파랑, 무효 = 빨강 점선) -> 놓으면 추가
//       Esc·pointercancel로 취소 / 무효한 곳에서 놓으면 아무것도 추가하지 않고 이유를 안내

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Obstacle, Point } from '../types/domain';
import { DRAG_START_PX, OBSTACLE_MIN } from '../domain/constants';
import { getFailureMessage } from '../domain/messages';
import { buildDrawTargets, computeDrawPreview } from '../domain/roomDraw';
import type { AreaPreview } from '../domain/roomDraw';
import { useEditor } from '../state/EditorContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { createId } from '../util/id';

export interface UseRoomDrawResult {
    preview: AreaPreview | null; // 그리는 중일 때만 있음
    startDraw: (event: ReactPointerEvent<HTMLElement>) => void;
}

// toWorld: 브라우저 화면 좌표 -> cm 좌표, scale: 현재 배율, onDrawn: 구역이 추가되었을 때 호출
export const useRoomDraw = (
    toWorld: (client: Point) => Point | null,
    scale: number,
    onDrawn: () => void
): UseRoomDrawResult => {
    const { dispatch, doc } = useEditor();
    const { settings } = useSettings();
    const { showToast } = useToast();

    const [preview, setPreview] = useState<AreaPreview | null>(null);
    const cleanup = useRef<(() => void) | null>(null);

    // startDraw는 항상 같은 함수여야 하므로 최신 값은 ref로 읽음
    const latest = useRef({ doc, settings, scale, toWorld, dispatch, showToast, onDrawn });
    useEffect(() => {
        latest.current = { doc, settings, scale, toWorld, dispatch, showToast, onDrawn };
    });

    const endSession = useCallback(() => {
        cleanup.current?.();
        cleanup.current = null;
        setPreview(null);
    }, []);

    const startDraw = useCallback(
        (event: ReactPointerEvent<HTMLElement>) => {
            const { toWorld: toWorldNow, doc: docNow } = latest.current;
            const startWorld = toWorldNow({ x: event.clientX, y: event.clientY });
            if (!startWorld) return;

            cleanup.current?.();

            const pointerId = event.pointerId;
            const startX = event.clientX;
            const startY = event.clientY;
            const targets = buildDrawTargets(docNow);
            let started = false;
            let last: AreaPreview | null = null;

            const handleMove = (e: PointerEvent) => {
                if (e.pointerId !== pointerId) return;
                if (!started) {
                    if (Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_START_PX) return;
                    started = true;
                }

                const current = latest.current;
                const world = current.toWorld({ x: e.clientX, y: e.clientY });
                if (!world) return;

                last = computeDrawPreview(startWorld, world, current.doc, targets, {
                    scale: current.scale,
                    grid: current.settings.gridEnabled ? current.settings.gridSize : null,
                    edgeSnap: current.settings.edgeSnapEnabled,
                });
                setPreview(last);
            };

            const handleUp = (e: PointerEvent) => {
                if (e.pointerId !== pointerId) return;
                const result = last;
                endSession();
                if (!started || !result) return; // 끌지 않고 뗌

                const { dispatch: send, showToast: notify, onDrawn: done } = latest.current;
                if (result.valid) {
                    const obstacle: Obstacle = { id: createId(), ...result.rect, kind: 'other', label: '' };
                    send({ type: 'ADD_OBSTACLE', obstacle });
                    done();
                } else if (result.tooSmall) {
                    notify(`배치 불가 구역은 가로·세로 ${OBSTACLE_MIN}cm 이상이어야 해요.`, 'error');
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

    return { preview, startDraw };
};
