// src/components/editor/EditorScreen.tsx
// 주요 기능: 에디터 화면 전체 - 도구 모음 + 카탈로그(왼쪽) + 캔버스(가운데) + 정보 패널(오른쪽)을 조립하고, 가구 추가를 처리
// 적용 개념: 커스텀 훅 조합(useViewport, useAutosave), Context 사용, 이벤트 처리 함수에서 '검사 -> 안내 또는 dispatch' 흐름
// 상호작용 연계: EditorProvider 안에서만 렌더링됨. 카탈로그에서 가구를 누르면 handleAdd가
//               ① 가구 수 한도 확인 ② findFreeSpot으로 빈 자리 찾기 ③ addItem으로 규칙 확인 ④ dispatch(ADD_ITEM) 순서로 처리함. (FR-CAT-05)
//               '견적·내보내기' 버튼은 저장을 마친 뒤 결과 화면으로 이동함(7단계). 되돌리기·다시 실행, PNG 저장, 저장 실패 때의 JSON 백업(8단계)도 여기서 연결함.
//               방 설정 모드(6단계)에서는 가구를 놓지 않고 안내만 함. 모드 전환과 '구역 그리기' 도구 상태도 여기서 들고 있음.
//               저장은 useAutosave가 알아서 함(저장 실패는 토스트로 안내). 키보드 단축키는 useKeyboardShortcuts가 한 번만 등록함(5단계).

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FurnitureType } from '../../types/domain';
import { addItem } from '../../domain/commands';
import { FREE_SPOT_MIN_STEP } from '../../domain/constants';
import { serializeRoom } from '../../domain/roomFile';
import { createItemFromType } from '../../domain/furniture';
import { getFailureMessage } from '../../domain/messages';
import { findFreeSpot } from '../../domain/placement';
import { useEditor } from '../../state/EditorContext';
import { buildDocument, getCanRedo, getCanUndo } from '../../state/selectors';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { useAutosave } from '../../hooks/useAutosave';
import type { StartCatalogDrag } from '../../hooks/useCatalogDrag';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { usePageScrollLock } from '../../hooks/usePageScrollLock';
import { useViewport } from '../../hooks/useViewport';
import { getSaveFailureMessage } from '../../storage/messages';
import { downloadTextFile } from '../../util/download';
import { makeRoomJsonFileName } from '../../util/fileName';
import { createId } from '../../util/id';
import { exportRoomPng } from '../scene/exportRoomPng';
import type { EditorMode } from '../../state/editorReducer';
import CatalogPanel from './CatalogPanel';
import EditorSidePanel from './EditorSidePanel';
import RoomCanvas from './RoomCanvas';
import type { RoomTool } from './RoomSettingsPanel';
import Toolbar from './Toolbar';

const EditorScreen: React.FC = () => {
    const { state, dispatch, doc } = useEditor();
    const { settings } = useSettings();
    const { showToast } = useToast();

    const containerRef = useRef<HTMLDivElement>(null);
    const viewport = useViewport(containerRef, doc.room);
    const { status, saveNow } = useAutosave(state);
    const navigate = useNavigate();
    useKeyboardShortcuts();
    usePageScrollLock(); // 넓은 화면에서는 페이지 자체가 스크롤되지 않게 (도구 모음 위에서 휠을 돌려도 화면 전체가 내려가지 않음)

    // 카탈로그 카드를 캔버스로 끌어다 놓기 (9단계): 실제 처리는 RoomCanvas의 useCatalogDrag가 하고, 카탈로그는 이 ref를 통해 시작만 알림
    const catalogDragRef = useRef<StartCatalogDrag | null>(null);
    const handleCatalogDragStart = useCallback(
        (event: PointerEvent<HTMLElement>, type: FurnitureType) => catalogDragRef.current?.(event, type),
        []
    );

    // 견적·내보내기 화면은 '저장된 상태'를 보여주므로, 이동하기 전에 대기 중인 저장을 끝냄 (FR-SAV-01)
    const handleOpenResult = useCallback(async () => {
        await saveNow();
        navigate(`/result/${state.meta.id}`);
    }, [saveNow, navigate, state.meta.id]);

    // 방 설정 모드의 도구(구역 그리기). 배치 모드에서는 항상 '선택'으로 취급
    const [roomTool, setRoomTool] = useState<RoomTool>('select');
    const tool: RoomTool = state.mode === 'room' ? roomTool : 'select';

    const handleModeChange = useCallback(
        (mode: EditorMode) => {
            dispatch({ type: 'SET_MODE', mode });
            setRoomTool('select');
        },
        [dispatch]
    );

    // 저장에 실패하면 안내 + JSON 백업 권유 (도구 모음의 '저장 실패' 표시·'JSON 백업' 버튼과 함께). 편집은 계속할 수 있음 (FR-SAV-06)
    useEffect(() => {
        if (status.kind === 'error') {
            showToast(`${getSaveFailureMessage(status.reason)} 지금 작업은 도구 모음의 "JSON 백업"으로 파일에 저장해 둘 수 있어요.`, 'error');
        }
    }, [status, showToast]);

    // ── 되돌리기·다시 실행 (버튼, 단축키는 useKeyboardShortcuts) ──
    const handleUndo = useCallback(() => dispatch({ type: 'UNDO' }), [dispatch]);
    const handleRedo = useCallback(() => dispatch({ type: 'REDO' }), [dispatch]);

    // ── 내보내기: '지금 화면의 상태'(저장 전 변경 포함)를 내보냄 ──
    const [isExporting, setIsExporting] = useState(false);

    const handleExportPng = useCallback(async () => {
        if (isExporting) return;
        setIsExporting(true);
        try {
            const now = new Date();
            await exportRoomPng(buildDocument(state, now.toISOString()), now);
            showToast('이미지(PNG)를 저장했어요.', 'success');
        } catch {
            showToast('이미지로 저장하지 못했어요.', 'error');
        } finally {
            setIsExporting(false);
        }
    }, [isExporting, state, showToast]);

    const handleExportJson = useCallback(() => {
        const roomDoc = buildDocument(state, new Date().toISOString());
        downloadTextFile(makeRoomJsonFileName(roomDoc.name), serializeRoom(roomDoc), 'application/json', false);
        showToast('방 파일(JSON)을 저장했어요.', 'success');
    }, [state, showToast]);

    // 카탈로그의 가구를 방 중앙에서 가장 가까운 빈 자리에 놓음
    const handleAdd = useCallback(
        (type: FurnitureType) => {
            if (state.mode === 'room') {
                showToast('가구는 "배치" 모드에서 놓을 수 있어요.', 'info');
                return;
            }

            const spot = findFreeSpot(
                { width: type.width, depth: type.depth },
                type.allowOverlap,
                { room: doc.room, items: doc.items },
                undefined,
                Math.max(settings.gridSize, FREE_SPOT_MIN_STEP)
            );
            if (!spot) {
                showToast(getFailureMessage('no-space'), 'error');
                return;
            }

            const item = createItemFromType(type, createId(), spot.x, spot.y);

            // reducer가 같은 검사를 다시 하지만, 실패 이유(가구 수 한도 등)를 안내하려면 먼저 확인해야 함
            const result = addItem(doc, item);
            if (!result.ok) {
                showToast(getFailureMessage(result.code, result.count), 'error');
                return;
            }
            dispatch({ type: 'ADD_ITEM', item });
        },
        [doc, dispatch, settings.gridSize, showToast, state.mode]
    );

    return (
        <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col lg:h-[calc(100dvh-3.5rem)] lg:overflow-hidden">
            <Toolbar
                roomName={state.meta.name}
                saveStatus={status}
                scale={viewport.view.scale}
                onZoomIn={viewport.zoomIn}
                onZoomOut={viewport.zoomOut}
                onFit={viewport.fit}
                mode={state.mode}
                onModeChange={handleModeChange}
                onOpenResult={() => void handleOpenResult()}
                canUndo={getCanUndo(state)}
                canRedo={getCanRedo(state)}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onExportPng={() => void handleExportPng()}
                isExporting={isExporting}
                onExportJson={handleExportJson}
            />

            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <aside
                    aria-label="가구 카탈로그"
                    className="max-h-[28rem] shrink-0 border-b border-slate-200 bg-white lg:max-h-none lg:w-72 lg:border-r lg:border-b-0"
                >
                    <CatalogPanel onAdd={handleAdd} onDragStart={handleCatalogDragStart} />
                </aside>

                <section aria-label="배치 영역" className="relative min-h-[22rem] min-w-0 flex-1">
                    <RoomCanvas
                        containerRef={containerRef}
                        view={viewport.view}
                        isReady={viewport.isReady}
                        onPan={viewport.panBy}
                        toWorld={viewport.toWorld}
                        tool={tool}
                        onToolDone={() => setRoomTool('select')}
                        catalogDragRef={catalogDragRef}
                    />
                </section>

                <aside
                    aria-label="방과 가구 정보"
                    className="shrink-0 overflow-y-auto overscroll-contain border-t border-slate-200 bg-white lg:w-72 lg:border-t-0 lg:border-l"
                >
                    <EditorSidePanel tool={tool} onToolChange={setRoomTool} />
                </aside>
            </div>
        </div>
    );
};

export default EditorScreen;
