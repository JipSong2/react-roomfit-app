// src/components/editor/RoomCanvas.tsx
// 주요 기능: 방 배치 캔버스 - 방과 가구를 그리고, 마우스·키보드로 화면을 이동하고, 가구를 선택하게 해주는 영역
// 적용 개념: SVG 변환(translate·scale로 확대/이동), 포인터 이벤트(드래그 vs 클릭 구분), setPointerCapture, useRef(드래그 진행 정보), 접근성
// 상호작용 연계: 확대·이동 값(view)은 useViewport 훅이 관리하고 이 컴포넌트는 받아서 그림 / 에디터 상태는 useEditor, 설정은 useSettings에서 읽음.
//               그리는 내용은 RoomScene(정적 렌더러)이 담당하고, 이 컴포넌트는 그 위에 선택 테두리, 드래그 고스트, 가이드선, 벽 거리를 얹음.
//               가구 드래그는 useItemDrag 훅이 처리하고(5단계), 여기서는 그 결과(drag 상태)를 그림.
//               화면 이동: 빈 곳 끌기 / 스페이스+끌기 / 휠 버튼 끌기 / 스페이스를 누른 채 마우스만 움직이기(가구를 끄는 도중 포함) / 가구를 끄는 도중 휠 버튼 누르고 움직이기.
//               카탈로그 카드를 이 캔버스로 끌어다 놓으면 놓은 위치에 가구를 추가함(useCatalogDrag, 9단계, FR-PLC-17).
//               방 설정 모드(6단계)에서는 가구를 흐리게 하고, 구역을 선택·끌어 옮기거나(useObstacleDrag) 빈 바닥을 끌어 새 구역을 그림(useRoomDraw).
//
// [화면 이동] 빈 곳을 끌기(3px 이상 움직이면 이동), 스페이스 + 끌기, 마우스 휠 버튼 끌기
// [선택]      가구 클릭·Enter·Tab 포커스로 선택 / 빈 곳을 '클릭'(끌지 않고)하면 선택 해제
// [방 설정]   '구역 그리기' 도구가 켜져 있으면 빈 바닥 끌기 = 사각형 그리기(화면 이동은 스페이스+끌기·휠 버튼), 아니면 구역 클릭·끌기 / 선택한 문·창문은 강조
// [이동]      가구를 끌면 고스트가 따라오고(놓을 수 없는 곳이면 빨강), 놓을 때 한 번에 이동 / 선택한 가구는 벽까지 거리를 표시

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import type { PointerEvent, RefObject } from 'react';
import type { Point, PlacedItem, Rect } from '../../types/domain';
import { createItemFromType } from '../../domain/furniture';
import { DRAG_START_PX } from '../../domain/constants';
import { getFootprint } from '../../domain/footprint';
import type { ViewState } from '../../domain/viewport';
import { useEditor } from '../../state/EditorContext';
import { getSelectedItem } from '../../state/selectors';
import { useSettings } from '../../context/SettingsContext';
import { useCatalogDrag } from '../../hooks/useCatalogDrag';
import type { StartCatalogDrag } from '../../hooks/useCatalogDrag';
import { useItemDrag } from '../../hooks/useItemDrag';
import { useObstacleDrag } from '../../hooks/useObstacleDrag';
import { useRoomDraw } from '../../hooks/useRoomDraw';
import { useSpaceKey } from '../../hooks/useSpaceKey';
import OpeningHighlight from '../scene/OpeningHighlight';
import RectOutline from '../scene/RectOutline';
import RoomScene from '../scene/RoomScene';
import SelectionOutline from '../scene/SelectionOutline';
import AreaGhost from './AreaGhost';
import CatalogDragChip from './CatalogDragChip';
import type { RoomTool } from './RoomSettingsPanel';
import DistanceGuides from './DistanceGuides';
import DragGhost from './DragGhost';
import SnapGuides from './SnapGuides';

interface RoomCanvasProps {
    containerRef: RefObject<HTMLDivElement | null>; // useViewport가 영역 크기를 재고 휠 이벤트를 붙일 요소
    view: ViewState;
    isReady: boolean; // 처음 '화면 맞춤'이 끝나기 전에는 그리지 않음 (엉뚱한 위치에 깜빡이는 것 방지)
    onPan: (dx: number, dy: number) => void;
    toWorld: (client: Point) => Point | null; // 브라우저 화면 좌표 -> cm 좌표 (가구·구역 드래그에서 사용)
    tool: RoomTool; // 방 설정 모드의 도구 (배치 모드에서는 항상 'select')
    onToolDone: () => void; // 구역을 그려서 추가한 뒤 도구를 '선택'으로 되돌릴 때
    catalogDragRef: RefObject<StartCatalogDrag | null>; // 카탈로그 카드 끌기를 시작하는 함수를 EditorScreen에 넘겨줌 (카탈로그는 캔버스 밖에 있으므로)
}

// 진행 중인 화면 이동(드래그) 정보
interface PanSession {
    pointerId: number;
    button: number; // 0 = 왼쪽 버튼, 1 = 휠 버튼
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean; // 이동으로 확정되었는지 (3px 이상 움직였거나, 스페이스/휠 버튼으로 시작)
}

const RoomCanvas: React.FC<RoomCanvasProps> = ({ containerRef, view, isReady, onPan, toWorld, tool, onToolDone, catalogDragRef }) => {
    const { state, dispatch, doc } = useEditor();
    const { settings } = useSettings();
    const isSpaceDown = useSpaceKey();

    const pan = useRef<PanSession | null>(null);
    // 클릭 없이 하는 화면 이동(스페이스를 누른 채 마우스 움직이기)과, 다른 버튼을 누른 채 휠 버튼을 누르는 이동에서 직전 마우스 위치
    const hoverPan = useRef<{ x: number; y: number } | null>(null);
    const chordPan = useRef<{ x: number; y: number } | null>(null);
    const [isPanning, setIsPanning] = useState(false);

    const { drag, startDrag } = useItemDrag(toWorld, view.scale);
    const { drag: obstacleDrag, startDrag: startObstacleDrag } = useObstacleDrag(toWorld, view.scale);
    const { drag: catalogDrag, startDrag: startCatalogDrag } = useCatalogDrag(containerRef, toWorld, view.scale);

    // 카탈로그 카드 끌기를 EditorScreen의 카탈로그가 시작할 수 있게 연결
    useEffect(() => {
        catalogDragRef.current = startCatalogDrag;
        return () => {
            catalogDragRef.current = null;
        };
    }, [catalogDragRef, startCatalogDrag]);
    const { preview: drawPreview, startDraw } = useRoomDraw(toWorld, view.scale, onToolDone);

    const isRoomMode = state.mode === 'room';
    const isDrawing = isRoomMode && tool === 'draw';

    const selectedItem = getSelectedItem(state);
    // 화면에서 항상 같은 크기(약 12px)로 보이도록 cm 단위 글자 크기를 정함
    const labelSize = 12 / view.scale;

    // RoomScene이 memo라서, 격자 옵션 객체를 매번 새로 만들지 않아야 드래그 중에 방 전체가 다시 그려지지 않음
    const grid = useMemo(
        () =>
            settings.gridEnabled
                ? {
                      size: settings.gridSize,
                      // 선 간격이 화면에서 6px보다 좁으면 숨김 (너무 촘촘하면 오히려 보기 어려움)
                      showMinor: settings.gridSize * view.scale >= 6,
                      showMajor: 100 * view.scale >= 6,
                  }
                : null,
        [settings.gridEnabled, settings.gridSize, view.scale]
    );

    // 끌고 있는 가구가 있으면 선택 테두리·벽 거리는 고스트 위치를 따라감 (놓을 수 없는 위치에서는 테두리를 숨김)
    const draggedItem: PlacedItem | null = drag ? (doc.items.find(item => item.id === drag.itemId) ?? null) : null;
    const outlineItem: PlacedItem | null = drag
        ? drag.valid && selectedItem
            ? { ...selectedItem, x: drag.rect.x, y: drag.rect.y }
            : null
        : selectedItem;

    // 방 설정 모드: 선택한 구역(끌고 있으면 미리보기 위치)과 선택한 문·창문
    const selection = state.selection;
    const selectedObstacle = selection?.kind === 'obstacle' ? doc.room.obstacles.find(o => o.id === selection.id) : undefined;
    const selectedOpening = selection?.kind === 'opening' ? doc.room.openings.find(o => o.id === selection.id) : undefined;
    const obstacleOutline: Rect | null =
        obstacleDrag && selectedObstacle?.id === obstacleDrag.obstacleId
            ? obstacleDrag.valid
                ? obstacleDrag.rect
                : null
            : selectedObstacle
              ? { x: selectedObstacle.x, y: selectedObstacle.y, width: selectedObstacle.width, depth: selectedObstacle.depth }
              : null;
    const areaGhost = drawPreview ?? obstacleDrag;

    // 카탈로그에서 끌어오는 가구의 미리보기 (캔버스 위에 있을 때만)
    const catalogPreview = catalogDrag?.preview ?? null;
    const catalogGhostItem = catalogDrag && catalogPreview ? createItemFromType(catalogDrag.type, '__new__', 0, 0) : null;

    const handleSelectObstacle = useCallback(
        (id: string) => dispatch({ type: 'SELECT', selection: { kind: 'obstacle', id } }),
        [dispatch]
    );

    const distanceRect = drag ? drag.rect : selectedItem ? getFootprint(selectedItem) : null;

    const handleSelectItem = useCallback(
        (id: string) => dispatch({ type: 'SELECT', selection: { kind: 'item', id } }),
        [dispatch]
    );

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 && event.button !== 1) return;

        // 구역 그리기 도구: 빈 바닥을 끌면 화면 이동 대신 사각형을 그림 (스페이스·휠 버튼은 계속 화면 이동)
        if (isDrawing && event.button === 0 && !isSpaceDown) {
            startDraw(event);
            return;
        }

        beginPan(event, event.button === 1 || isSpaceDown);
    };

    // 화면 이동 시작: startsPanImmediately면 3px 기다리지 않고 바로 이동 (스페이스+끌기, 휠 버튼 끌기)
    const beginPan = (event: PointerEvent<HTMLDivElement>, startsPanImmediately: boolean) => {
        pan.current = {
            pointerId: event.pointerId,
            button: event.button,
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            lastY: event.clientY,
            moved: startsPanImmediately,
        };

        event.currentTarget.setPointerCapture?.(event.pointerId); // 영역 밖으로 나가도 계속 이벤트를 받음
        if (startsPanImmediately) {
            event.preventDefault();
            setIsPanning(true);
        }
    };

    // 스페이스+끌기·휠 버튼 끌기는 가구·구역 위에서 눌러도 화면 이동이 되도록, 자식(가구·구역)보다 먼저 가로챔 (캡처 단계)
    const handlePointerDownCapture = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button === 1 || (event.button === 0 && isSpaceDown)) {
            event.stopPropagation();
            beginPan(event, true);
        }
    };

    // 클릭하지 않고 움직이는 동안의 화면 이동 (진행 중인 화면 이동 세션이 없을 때만)
    //  1) 스페이스를 누른 채 마우스(버튼 없음)를 움직이면 화면이 따라 움직임
    //  2) 가구·구역을 끄는 도중(왼쪽 버튼 누름)에 휠 버튼을 함께 누르고 움직이면 화면이 움직임
    //     ※ 이미 다른 버튼이 눌려 있으면 두 번째 버튼은 pointerdown이 아니라 pointermove(buttons 변화)로 오기 때문에 여기서 처리함
    const trackHoverPan = (event: PointerEvent<HTMLDivElement>) => {
        if (pan.current) {
            hoverPan.current = null;
            chordPan.current = null;
            return;
        }

        if (isSpaceDown) {
            const last = hoverPan.current;
            if (last) onPan(event.clientX - last.x, event.clientY - last.y);
            hoverPan.current = { x: event.clientX, y: event.clientY };
        } else {
            hoverPan.current = null;
        }

        if ((event.buttons & 4) !== 0) {
            const last = chordPan.current;
            if (last) onPan(event.clientX - last.x, event.clientY - last.y);
            chordPan.current = { x: event.clientX, y: event.clientY };
        } else {
            chordPan.current = null;
        }
    };

    // 휠 버튼을 누르면 브라우저가 '자동 스크롤'(커서를 오르내리면 스크롤되는 상태)을 켬. 평소에는 pointerdown을 막아서 안 켜지지만,
    // 다른 버튼을 누른 채 휠 버튼을 누르면 pointerdown이 오지 않으므로 mousedown 단계에서 따로 막음
    const handleMouseDownCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
        if (event.button === 1) event.preventDefault();
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
        trackHoverPan(event);

        const session = pan.current;
        if (!session || session.pointerId !== event.pointerId) return;

        if (!session.moved) {
            // 클릭과 구분: 3px 이상 움직여야 이동으로 인정
            const distance = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
            if (distance < DRAG_START_PX) return;

            // 이동으로 확정되는 순간까지 움직인 만큼을 한꺼번에 반영 (빠르게 끌어도 화면이 손을 그대로 따라오도록)
            session.moved = true;
            setIsPanning(true);
            onPan(event.clientX - session.startX, event.clientY - session.startY);
            session.lastX = event.clientX;
            session.lastY = event.clientY;
            return;
        }

        onPan(event.clientX - session.lastX, event.clientY - session.lastY);
        session.lastX = event.clientX;
        session.lastY = event.clientY;
    };

    const endPan = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
        const session = pan.current;
        if (!session || session.pointerId !== event.pointerId) return;

        pan.current = null;
        setIsPanning(false);
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }

        // 끌지 않고 빈 곳을 '클릭'했으면 선택 해제
        if (!cancelled && !session.moved && session.button === 0) {
            dispatch({ type: 'SELECT', selection: null });
        }
    };

    return (
        <div
            ref={containerRef}
            role="region"
            aria-label="방 배치 캔버스"
            className={`relative h-full w-full touch-none overflow-hidden bg-slate-100 select-none ${
                isPanning || isSpaceDown ? 'cursor-grabbing' : isDrawing ? 'cursor-crosshair' : 'cursor-default'
            }`}
            onMouseDownCapture={handleMouseDownCapture}
            onPointerDownCapture={handlePointerDownCapture}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={event => endPan(event, false)}
            onPointerCancel={event => endPan(event, true)}
        >
            <svg className="absolute inset-0 h-full w-full" role="group" aria-label="방 배치도">
                {isReady && (
                    <g transform={`translate(${view.panX} ${view.panY}) scale(${view.scale})`}>
                        <RoomScene
                            room={doc.room}
                            items={doc.items}
                            showLabels={settings.showLabels}
                            labelSize={labelSize}
                            grid={grid}
                            showDimensions={settings.showDimensions}
                            selectedItemId={selectedItem?.id ?? null}
                            onSelectItem={isRoomMode ? undefined : handleSelectItem}
                            draggingItemId={drag?.itemId ?? null}
                            onItemDragStart={isRoomMode ? undefined : startDrag}
                            dimItems={isRoomMode}
                            draggingObstacleId={obstacleDrag?.obstacleId ?? null}
                            onSelectObstacle={isRoomMode && !isDrawing ? handleSelectObstacle : undefined}
                            onObstacleDragStart={isRoomMode && !isDrawing ? startObstacleDrag : undefined}
                        />
                        {drag && <SnapGuides room={doc.room} guideXs={drag.guideXs} guideYs={drag.guideYs} extend={labelSize * 2} />}
                        {areaGhost && <SnapGuides room={doc.room} guideXs={areaGhost.guideXs} guideYs={areaGhost.guideYs} extend={labelSize * 2} />}
                        {isRoomMode && obstacleOutline && <RectOutline rect={obstacleOutline} />}
                        {isRoomMode && selectedOpening && <OpeningHighlight room={doc.room} opening={selectedOpening} />}
                        {catalogPreview && (
                            <SnapGuides room={doc.room} guideXs={catalogPreview.guideXs} guideYs={catalogPreview.guideYs} extend={labelSize * 2} />
                        )}
                        {catalogPreview && catalogGhostItem && (
                            <DragGhost item={catalogGhostItem} rect={catalogPreview.rect} valid={catalogPreview.valid} />
                        )}
                        {catalogPreview && <DistanceGuides room={doc.room} rect={catalogPreview.rect} labelSize={labelSize} />}
                        {areaGhost && <AreaGhost rect={areaGhost.rect} valid={areaGhost.valid} labelSize={labelSize} />}
                        {outlineItem && <SelectionOutline item={outlineItem} />}
                        {drag && draggedItem && <DragGhost item={draggedItem} rect={drag.rect} valid={drag.valid} />}
                        {distanceRect && <DistanceGuides room={doc.room} rect={distanceRect} labelSize={labelSize} />}
                    </g>
                )}
            </svg>

            {catalogDrag && (
                <CatalogDragChip
                    type={catalogDrag.type}
                    client={catalogDrag.client}
                    status={catalogPreview ? (catalogPreview.valid ? 'valid' : 'invalid') : 'outside'}
                />
            )}

            <p className="pointer-events-none absolute bottom-2 left-3 text-xs text-slate-400">
                {isDrawing
                    ? '빈 바닥을 끌어서 구역 그리기 · Esc: 취소 · 스페이스+끌기: 화면 이동'
                    : isRoomMode
                      ? '구역을 눌러 선택하고 끌어 이동 · 휠: 확대·축소 · 빈 곳을 끌면 화면 이동'
                      : '가구를 끌어 이동 · 휠: 확대·축소 · 빈 곳을 끌거나 스페이스+끌기: 화면 이동'}
            </p>
        </div>
    );
};

export default RoomCanvas;
