// src/pages/RoomListPage.tsx (방 목록 `/`)
// 주요 기능: 저장된 방을 카드로 보여주고, 새 방 만들기 / 열기 / 이름 변경 / 복제 / 삭제를 제공 (FR-ROOM-06)
// 적용 개념: useState·useEffect(데이터 불러오기), 비동기 처리(async/await), 로딩·오류·빈 상태 구분,
//           Repository로 저장소 접근, Context(토스트), 조건부 렌더링
// 상호작용 연계: storage의 repositories.rooms로 읽고 쓰며, '/new'(방 만들기)와 '/editor/:roomId'(에디터)로 이동.
//               방 최대 50개. 'JSON 불러오기'(8단계, FR-SAV-04): 파일을 검증해서 통과하면 새 ID의 새 방으로 추가하고(기존 방은 덮어쓰지 않음),
//               실패하면 어떤 항목이 문제인지 대화상자로 알리고 아무것도 추가하지 않음.
//               읽을 수 없는(손상된) 방 데이터는 목록에서 빼고, 위에 안내를 띄워서 지울 수 있게 함(FR-UI-03).

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import type { RoomDocument } from '../types/domain';
import { MAX_ROOMS } from '../domain/constants';
import { MAX_IMPORT_BYTES, parseRoomFile, prepareImportedRoom } from '../domain/roomFile';
import { useToast } from '../context/ToastContext';
import { repositories } from '../storage';
import { getSaveFailureMessage } from '../storage/messages';
import { createId } from '../util/id';
import { buildCopyName } from '../util/roomInput';
import Button, { buttonClass } from '../components/common/Button';
import ConfirmModal from '../components/common/ConfirmModal';
import Modal from '../components/common/Modal';
import BrokenRoomsNotice from '../components/list/BrokenRoomsNotice';
import RenameRoomModal from '../components/list/RenameRoomModal';
import RoomCard from '../components/list/RoomCard';

const RoomListPage: React.FC = () => {
    const { showToast } = useToast();

    const [rooms, setRooms] = useState<RoomDocument[] | null>(null); // null = 불러오는 중
    const [loadFailed, setLoadFailed] = useState(false);
    const [brokenCount, setBrokenCount] = useState(0); // 읽을 수 없어서 목록에서 뺀 방 데이터 수
    const [renameTarget, setRenameTarget] = useState<RoomDocument | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<RoomDocument | null>(null);
    const [importErrors, setImportErrors] = useState<string[] | null>(null); // 불러오기에 실패한 이유 (null이면 대화상자 닫힘)
    const fileInputRef = useRef<HTMLInputElement>(null);

    const reload = useCallback(async () => {
        try {
            const [list, broken] = await Promise.all([repositories.rooms.listRooms(), repositories.rooms.countBrokenRooms()]);
            setRooms(list);
            setBrokenCount(broken);
            setLoadFailed(false);
        } catch {
            setLoadFailed(true);
        }
    }, []);

    useEffect(() => {
        void reload();
    }, [reload]);

    const isFull = rooms !== null && rooms.length >= MAX_ROOMS;

    // ── 복제: 새 id와 '(복사본)' 이름으로 같은 내용을 저장 ──
    const handleDuplicate = async (doc: RoomDocument) => {
        if (isFull) {
            showToast(`방은 ${MAX_ROOMS}개까지 만들 수 있어요. 안 쓰는 방을 삭제해 주세요.`, 'error');
            return;
        }

        const now = new Date().toISOString();
        const result = await repositories.rooms.saveRoom({
            ...doc,
            id: createId(),
            name: buildCopyName(doc.name),
            createdAt: now,
            updatedAt: now,
        });

        if (!result.ok) {
            showToast(getSaveFailureMessage(result.reason), 'error');
            return;
        }
        showToast('방을 복제했어요.', 'success');
        await reload();
    };

    // ── 이름 변경: 다른 탭에서 바뀌었을 수 있으므로 저장 직전에 최신 문서를 다시 읽음 ──
    const handleRename = async (name: string) => {
        if (!renameTarget) return;
        const targetId = renameTarget.id;
        setRenameTarget(null);

        const latest = await repositories.rooms.loadRoom(targetId);
        if (!latest) {
            showToast('방을 찾을 수 없어요. 이미 삭제되었을 수 있어요.', 'error');
            await reload();
            return;
        }

        const result = await repositories.rooms.saveRoom({ ...latest, name, updatedAt: new Date().toISOString() });
        if (!result.ok) {
            showToast(getSaveFailureMessage(result.reason), 'error');
            return;
        }
        showToast('방 이름을 바꿨어요.', 'success');
        await reload();
    };

    // ── 손상된 방 데이터 지우기 (확인 대화상자는 BrokenRoomsNotice가 먼저 띄움) ──
    const handleClearBroken = async () => {
        try {
            const removed = await repositories.rooms.deleteBrokenRooms();
            showToast(`손상된 데이터 ${removed}개를 지웠어요.`, 'success');
        } catch {
            showToast('손상된 데이터를 지우지 못했어요. 다시 시도해 주세요.', 'error');
        }
        await reload();
    };

    // ── 삭제: 확인 대화상자에서 동의했을 때만 ──
    const handleDelete = async () => {
        if (!deleteTarget) return;
        const target = deleteTarget;
        setDeleteTarget(null);

        try {
            await repositories.rooms.deleteRoom(target.id);
            showToast(`"${target.name}" 방을 삭제했어요.`, 'success');
        } catch {
            showToast('방을 삭제하지 못했어요. 다시 시도해 주세요.', 'error');
        }
        await reload();
    };

    // ── JSON 불러오기: 형식·값·배치 규칙·버전을 모두 검증하고, 통과하면 새 ID의 새 방으로 저장 ──
    const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = ''; // 같은 파일을 다시 골라도 동작하도록 비움
        if (!file) return;

        if (isFull) {
            showToast(`방은 ${MAX_ROOMS}개까지 만들 수 있어요. 안 쓰는 방을 삭제해 주세요.`, 'error');
            return;
        }
        if (file.size > MAX_IMPORT_BYTES) {
            setImportErrors(['파일이 너무 커요. 5MB 이하의 RoomFit 파일을 골라 주세요.']);
            return;
        }

        let text: string;
        try {
            text = await file.text();
        } catch {
            setImportErrors(['파일을 읽지 못했어요.']);
            return;
        }

        const parsed = parseRoomFile(text);
        if (!parsed.ok) {
            setImportErrors(parsed.errors);
            return;
        }

        const result = await repositories.rooms.saveRoom(prepareImportedRoom(parsed.value, createId(), new Date().toISOString()));
        if (!result.ok) {
            showToast(getSaveFailureMessage(result.reason), 'error');
            return;
        }
        showToast(`"${parsed.value.name}" 방을 불러왔어요.`, 'success');
        await reload();
    };

    return (
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">내 방</h1>
                    {rooms !== null && (
                        <p className="mt-1 text-sm text-slate-500">
                            방 {rooms.length}개 (최대 {MAX_ROOMS}개)
                        </p>
                    )}
                </div>

                <div className="flex flex-wrap gap-2">
                    {/* 파일 선택창은 화면에서 숨기고 버튼으로 열기 */}
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".json,application/json"
                        className="sr-only"
                        tabIndex={-1}
                        aria-label="방 JSON 파일 선택"
                        onChange={event => void handleImportFile(event)}
                    />
                    <Button onClick={() => fileInputRef.current?.click()} disabled={isFull} title={isFull ? '방이 가득 찼어요. 안 쓰는 방을 삭제해 주세요.' : undefined}>
                        JSON 불러오기
                    </Button>

                    {isFull ? (
                        <Button variant="primary" disabled title="방이 가득 찼어요. 안 쓰는 방을 삭제해 주세요.">
                            새 방 만들기
                        </Button>
                    ) : (
                        <Link to="/new" className={buttonClass('primary')}>
                            새 방 만들기
                        </Link>
                    )}
                </div>
            </div>

            <BrokenRoomsNotice count={brokenCount} onClear={() => void handleClearBroken()} />

            <div className="mt-6">
                {rooms === null && !loadFailed && (
                    <p role="status" className="py-16 text-center text-slate-500">
                        방을 불러오는 중이에요…
                    </p>
                )}

                {loadFailed && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
                        <p className="text-red-800">방 목록을 불러오지 못했어요.</p>
                        <Button className="mt-3" onClick={() => void reload()}>
                            다시 시도
                        </Button>
                    </div>
                )}

                {rooms !== null && rooms.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                        <p className="text-lg font-medium text-slate-800">아직 방이 없어요</p>
                        <p className="mt-1 text-sm text-slate-500">
                            방 크기를 입력하고 가구를 놓아 보세요. 템플릿으로 빠르게 시작할 수도 있어요.
                        </p>
                        <Link to="/new" className={buttonClass('primary', 'md', 'mt-5')}>
                            첫 방 만들기
                        </Link>
                    </div>
                )}

                {rooms !== null && rooms.length > 0 && (
                    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {rooms.map(doc => (
                            <li key={doc.id}>
                                <RoomCard
                                    doc={doc}
                                    onRename={setRenameTarget}
                                    onDuplicate={target => void handleDuplicate(target)}
                                    onDelete={setDeleteTarget}
                                />
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* key: 다른 방의 이름 변경을 열 때마다 입력값을 새로 시작 */}
            <RenameRoomModal
                key={renameTarget?.id ?? 'closed'}
                target={renameTarget}
                onSubmit={name => void handleRename(name)}
                onClose={() => setRenameTarget(null)}
            />

            <Modal
                isOpen={importErrors !== null}
                title="불러올 수 없는 파일이에요"
                onClose={() => setImportErrors(null)}
                footer={<Button onClick={() => setImportErrors(null)}>닫기</Button>}
            >
                <p>아래 문제를 고친 뒤 다시 시도해 주세요. 방은 추가되지 않았어요.</p>
                <ul className="mt-3 max-h-60 list-disc space-y-1 overflow-y-auto pl-5">
                    {(importErrors ?? []).slice(0, 10).map((message, index) => (
                        <li key={index}>{message}</li>
                    ))}
                </ul>
                {(importErrors?.length ?? 0) > 10 && <p className="mt-2 text-xs text-slate-500">외 {(importErrors?.length ?? 0) - 10}개</p>}
            </Modal>

            <ConfirmModal
                isOpen={deleteTarget !== null}
                title="방을 삭제할까요?"
                message={
                    <>
                        <strong className="text-slate-900">{deleteTarget?.name}</strong> 방과 그 안의 가구 배치가 모두 사라지고,
                        되돌릴 수 없어요.
                    </>
                }
                confirmLabel="삭제"
                danger
                onConfirm={() => void handleDelete()}
                onCancel={() => setDeleteTarget(null)}
            />
        </div>
    );
};

export default RoomListPage;
