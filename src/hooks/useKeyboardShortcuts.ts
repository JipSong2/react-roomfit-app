// src/hooks/useKeyboardShortcuts.ts
// 주요 기능: 에디터 키보드 단축키 - R 회전, Delete/Backspace 삭제, Ctrl(Cmd)+D 복제, 방향키 이동, Esc 선택 해제 (FR-PLC-13)
// 적용 개념: Custom Hooks, window 키보드 이벤트, useRef(최신 값을 읽어 리스너는 한 번만 등록), 접근성(키보드만으로 조작)
// 상호작용 연계: EditorScreen이 호출. 실제 동작은 useItemActions를 공유함(속성 패널 버튼과 같은 검사·안내).
//               진행 중인 드래그의 Esc는 useItemDrag가 먼저 처리하므로 여기까지 오지 않음.
//               되돌리기(Ctrl/Cmd+Z)·다시 실행(Ctrl/Cmd+Shift+Z 또는 Ctrl+Y)은 8단계에서 추가됨. 입력칸 안에서는 브라우저 기본 실행 취소가 동작하도록 무시함.
//
// 규칙
//   - 입력칸(input·textarea·select·contenteditable)이나 대화상자 안에서는 무시
//   - 키 판별은 event.code(물리적 키 위치)로 해서 한글 입력 상태에서도 R, D가 동작함
//   - 방향키 이동 거리: 격자가 켜져 있으면 격자 간격, 꺼져 있으면 1cm, Shift를 누르면 1cm

import { useEffect, useRef } from 'react';
import { getKeyboardStep } from '../domain/drag';
import { useEditor } from '../state/EditorContext';
import { getSelectedItem } from '../state/selectors';
import { useSettings } from '../context/SettingsContext';
import { useItemActions } from './useItemActions';

// 글자를 입력하는 중이거나 대화상자 안이면 단축키를 쓰지 않음
const isTypingTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return true;
    if (target instanceof HTMLElement && target.isContentEditable) return true;
    return target.closest('[role="dialog"]') !== null;
};

const ARROWS: Record<string, { dx: number; dy: number }> = {
    ArrowLeft: { dx: -1, dy: 0 },
    ArrowRight: { dx: 1, dy: 0 },
    ArrowUp: { dx: 0, dy: -1 },
    ArrowDown: { dx: 0, dy: 1 },
};

export const useKeyboardShortcuts = (): void => {
    const { state, dispatch } = useEditor();
    const { settings } = useSettings();
    const actions = useItemActions();
    const selected = getSelectedItem(state);

    const latest = useRef({ selected, actions, settings, dispatch });
    useEffect(() => {
        latest.current = { selected, actions, settings, dispatch };
    });

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || isTypingTarget(event.target)) return;

            const { selected: item, actions: itemActions, settings: current, dispatch: send } = latest.current;

            // Ctrl(맥은 Cmd) 조합
            if (event.ctrlKey || event.metaKey) {
                if (event.code === 'KeyZ' && !event.altKey) {
                    event.preventDefault();
                    send({ type: event.shiftKey ? 'REDO' : 'UNDO' });
                    return;
                }
                if (event.code === 'KeyY' && !event.shiftKey && !event.altKey) {
                    event.preventDefault();
                    send({ type: 'REDO' });
                    return;
                }
                if (event.code === 'KeyD' && !event.shiftKey && !event.altKey && item) {
                    event.preventDefault(); // 브라우저의 '북마크 추가' 방지
                    if (!event.repeat) itemActions.duplicate(item.id);
                }
                return;
            }
            if (event.altKey) return;

            if (event.code === 'Escape') {
                send({ type: 'SELECT', selection: null });
                return;
            }

            if (!item) return;

            const arrow = ARROWS[event.code];
            if (arrow) {
                event.preventDefault(); // 페이지가 스크롤되지 않게
                const step = getKeyboardStep(current.gridEnabled ? current.gridSize : null, event.shiftKey);
                itemActions.nudge(item.id, arrow.dx * step, arrow.dy * step, !event.repeat);
                return;
            }

            if (event.repeat) return;

            if (event.code === 'KeyR') {
                event.preventDefault();
                itemActions.rotate(item.id);
            } else if (event.code === 'Delete' || event.code === 'Backspace') {
                event.preventDefault(); // Backspace로 '뒤로 가기'가 되지 않게
                itemActions.remove(item.id);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);
};
