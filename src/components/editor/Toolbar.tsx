// src/components/editor/Toolbar.tsx
// 주요 기능: 에디터 상단 도구 모음 - 목록으로 돌아가기, 방 이름, 저장 상태, 확대·축소·화면 맞춤, 설정
// 적용 개념: Props 전달, 조건부 문구, 접근성(aria-live로 저장 상태 알림, 버튼 이름)
// 상호작용 연계: EditorScreen이 useViewport의 값과 함수, useAutosave의 저장 상태를 넘겨줌. (FR-UI-02, FR-SAV-01, FR-PLC-16)
//               모드 전환(배치/방 설정)은 6단계, 견적·내보내기 화면으로 가는 버튼은 7단계에서 추가됨. 되돌리기·다시 실행, PNG 저장, 저장 실패 때의 JSON 백업 버튼은 8단계에서 추가됨.

import { Link } from 'react-router-dom';
import type { EditorMode } from '../../state/editorReducer';
import type { SaveStatus } from '../../hooks/useAutosave';
import { formatTime } from '../../util/format';
import Button, { buttonClass } from '../common/Button';
import SettingsPopover from './SettingsPopover';

interface ToolbarProps {
    roomName: string;
    saveStatus: SaveStatus;
    scale: number; // 현재 확대 배율 (1cm가 몇 px인지)
    onZoomIn: () => void;
    onZoomOut: () => void;
    onFit: () => void;
    mode: EditorMode;
    onModeChange: (mode: EditorMode) => void;
    onOpenResult: () => void; // 견적·내보내기 화면으로 (이동 전에 저장을 끝내는 일은 부모가 함)
    canUndo: boolean;
    canRedo: boolean;
    onUndo: () => void;
    onRedo: () => void;
    onExportPng: () => void;
    isExporting: boolean; // PNG를 만드는 중에는 버튼을 막음
    onExportJson: () => void; // 저장이 실패했을 때 나타나는 'JSON 백업'
}

const MODES: { value: EditorMode; label: string }[] = [
    { value: 'place', label: '배치' },
    { value: 'room', label: '방 설정' },
];

const describeSaveStatus = (status: SaveStatus): string => {
    switch (status.kind) {
        case 'idle':
            return '변경 사항은 자동으로 저장돼요';
        case 'saving':
            return '저장 중…';
        case 'saved':
            return `저장됨 ${formatTime(status.at)}`;
        case 'error':
            return '저장 실패';
    }
};

const Toolbar: React.FC<ToolbarProps> = ({ roomName, saveStatus, scale, onZoomIn, onZoomOut, onFit, mode, onModeChange, onOpenResult, canUndo, canRedo, onUndo, onRedo, onExportPng, isExporting, onExportJson }) => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 bg-white px-4 py-2">
        <Link to="/" className={buttonClass('ghost', 'sm')}>
            ← 목록
        </Link>

        <h1 className="max-w-[16rem] truncate text-base font-bold text-slate-900" title={roomName}>
            {roomName}
        </h1>

        {/* 저장 상태가 바뀌면 스크린 리더가 읽어줌. 실패는 색과 함께 글자로도 구분 */}
        <p
            role="status"
            aria-live="polite"
            className={`text-xs ${saveStatus.kind === 'error' ? 'font-medium text-red-600' : 'text-slate-500'}`}
        >
            {describeSaveStatus(saveStatus)}
        </p>

        {/* 편집 모드: 배치(가구) / 방 설정(구역·문·창문·방 크기) */}
        <div role="group" aria-label="편집 모드" className="flex rounded-lg border border-slate-300 bg-white p-0.5">
            {MODES.map(({ value, label }) => (
                <button
                    key={value}
                    type="button"
                    aria-pressed={mode === value}
                    onClick={() => onModeChange(value)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                        mode === value ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    {label}
                </button>
            ))}
        </div>

        {/* 되돌리기·다시 실행 (되돌릴 곳이 없으면 비활성) */}
        <div role="group" aria-label="되돌리기" className="flex items-center gap-1">
            <Button size="sm" onClick={onUndo} disabled={!canUndo} aria-label="되돌리기" title="되돌리기 (Ctrl+Z)" aria-keyshortcuts="Control+Z">
                ↶ 되돌리기
            </Button>
            <Button size="sm" onClick={onRedo} disabled={!canRedo} aria-label="다시 실행" title="다시 실행 (Ctrl+Shift+Z)" aria-keyshortcuts="Control+Shift+Z Control+Y">
                ↷ 다시 실행
            </Button>
        </div>

        <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-1" role="group" aria-label="확대·축소">
                <Button size="sm" onClick={onZoomOut} aria-label="축소">
                    −
                </Button>
                <span className="w-12 text-center text-sm tabular-nums text-slate-600" aria-label="현재 배율">
                    {Math.round(scale * 100)}%
                </span>
                <Button size="sm" onClick={onZoomIn} aria-label="확대">
                    +
                </Button>
                <Button size="sm" onClick={onFit}>
                    맞춤
                </Button>
            </div>

            <SettingsPopover />

            {/* 저장에 실패했을 때만: 지금 작업을 파일로 백업하도록 권유 (FR-SAV-06) */}
            {saveStatus.kind === 'error' && (
                <Button size="sm" variant="danger" onClick={onExportJson}>
                    JSON 백업
                </Button>
            )}

            <Button size="sm" onClick={onExportPng} disabled={isExporting}>
                {isExporting ? '만드는 중…' : 'PNG 저장'}
            </Button>

            <Button size="sm" variant="primary" onClick={onOpenResult}>
                견적·내보내기 →
            </Button>
        </div>
    </div>
);

export default Toolbar;
