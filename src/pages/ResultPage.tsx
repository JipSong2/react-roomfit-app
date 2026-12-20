// src/pages/ResultPage.tsx (견적·내보내기 `/result/:roomId`)
// 주요 기능: 저장된 방을 큰 미리보기로 보여주고, 총 가격·점유율·예산 상태, 품목별 소계 표, 구매 목록 CSV 저장·텍스트 복사를 제공 (FR-EST-01~05, FR-UI-01)
// 적용 개념: useParams, useEffect(비동기 불러오기와 취소 처리), 로딩·없음·준비 세 가지 상태, 파생 값(useMemo), 파일 내려받기(Blob), 클립보드
// 상호작용 연계: storage의 repositories.rooms.loadRoom으로 '저장된 상태'를 읽음(에디터는 이동 전에 저장을 끝냄). 계산은 domain/pricing, 문자열은 domain/quoteExport,
//               파일·복사는 util/download·util/clipboard가 담당. 에디터('/editor/:roomId')로 돌아가는 링크 제공.
//               PNG 저장(FR-SAV-05)·JSON 저장(FR-SAV-03)은 8단계에서 추가됨: PNG는 components/scene/exportRoomPng, JSON은 domain/roomFile.serializeRoom.

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { RoomDocument } from '../types/domain';
import { buildQuoteLines, calcOccupancyPercent, calcTotalPrice } from '../domain/pricing';
import { buildQuoteCsv, buildQuoteText } from '../domain/quoteExport';
import { serializeRoom } from '../domain/roomFile';
import { useToast } from '../context/ToastContext';
import { repositories } from '../storage';
import { copyText } from '../util/clipboard';
import { downloadTextFile } from '../util/download';
import { makeFileName, makeRoomJsonFileName } from '../util/fileName';
import { formatWon } from '../util/format';
import Button, { buttonClass } from '../components/common/Button';
import BudgetStatus from '../components/estimate/BudgetStatus';
import OccupancyBar from '../components/estimate/OccupancyBar';
import QuoteTable from '../components/estimate/QuoteTable';
import { exportRoomPng } from '../components/scene/exportRoomPng';
import RoomPreview from '../components/scene/RoomPreview';

type LoadState = { kind: 'loading' } | { kind: 'missing' } | { kind: 'ready'; document: RoomDocument };

const ResultContent: React.FC<{ doc: RoomDocument }> = ({ doc }) => {
    const { showToast } = useToast();
    const [isExporting, setIsExporting] = useState(false);

    const lines = useMemo(() => buildQuoteLines(doc.items), [doc.items]);
    const total = useMemo(() => calcTotalPrice(doc.items), [doc.items]);
    const occupancy = useMemo(() => calcOccupancyPercent(doc.room, doc.items), [doc.room, doc.items]);

    // 방이 클수록 글자도 키워서, 큰 미리보기에서 가구 이름이 읽히게 함 (cm 단위)
    const labelSize = Math.max(doc.room.width, doc.room.depth) / 40;

    const handleDownloadCsv = () => {
        // 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM을 붙여서 저장
        downloadTextFile(makeFileName(doc.name, '견적', 'csv'), buildQuoteCsv(lines, total), 'text/csv;charset=utf-8', true);
        showToast('구매 목록(CSV)을 저장했어요.', 'success');
    };

    const handlePng = async () => {
        if (isExporting) return;
        setIsExporting(true);
        try {
            await exportRoomPng(doc, new Date());
            showToast('이미지(PNG)를 저장했어요.', 'success');
        } catch {
            showToast('이미지로 저장하지 못했어요.', 'error');
        } finally {
            setIsExporting(false);
        }
    };

    const handleJson = () => {
        downloadTextFile(makeRoomJsonFileName(doc.name), serializeRoom(doc), 'application/json', false);
        showToast('방 파일(JSON)을 저장했어요.', 'success');
    };

    const handleCopy = async () => {
        const ok = await copyText(buildQuoteText(doc.name, lines, total));
        showToast(ok ? '구매 목록을 복사했어요.' : '복사하지 못했어요. 브라우저 설정을 확인해 주세요.', ok ? 'success' : 'error');
    };

    return (
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
                <Link to={`/editor/${doc.id}`} className={buttonClass('ghost', 'sm')}>
                    ← 에디터로
                </Link>
                <h1 className="min-w-0 truncate text-xl font-bold text-slate-900" title={doc.name}>
                    {doc.name}
                </h1>
                <span className="text-sm text-slate-500">
                    {doc.room.width}×{doc.room.depth} cm · 가구 {doc.items.length}개
                </span>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <section aria-label="배치 미리보기" className="rounded-xl border border-slate-200 bg-white p-4">
                    <RoomPreview
                        room={doc.room}
                        items={doc.items}
                        ariaLabel={`${doc.name} 배치도`}
                        showLabels
                        labelSize={labelSize}
                        className="h-[min(70vh,42rem)] w-full"
                    />
                </section>

                <section aria-label="견적" className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
                    <div>
                        <p className="text-sm text-slate-500">총 가격</p>
                        <p className="text-3xl font-bold text-slate-900">{formatWon(total)}</p>
                    </div>

                    <OccupancyBar percent={occupancy} />

                    <div>
                        <BudgetStatus total={total} budget={doc.budget} />
                        {doc.budget !== null && <p className="mt-1 text-xs text-slate-500">목표 예산 {formatWon(doc.budget)}</p>}
                        <p className="mt-1 text-xs text-slate-400">예산은 에디터의 견적 패널에서 바꿀 수 있어요.</p>
                    </div>

                    <QuoteTable lines={lines} total={total} />

                    <div className="flex flex-wrap gap-2">
                        <Button variant="primary" onClick={() => void handlePng()} disabled={isExporting}>
                            {isExporting ? '만드는 중…' : 'PNG 저장'}
                        </Button>
                        <Button onClick={handleJson}>JSON 저장</Button>
                        <Button onClick={handleDownloadCsv}>CSV 저장</Button>
                        <Button onClick={() => void handleCopy()}>텍스트 복사</Button>
                    </div>
                </section>
            </div>
        </div>
    );
};

const ResultPage: React.FC = () => {
    const { roomId } = useParams<{ roomId: string }>();
    const [loadState, setLoadState] = useState<LoadState>({ kind: 'loading' });

    useEffect(() => {
        let cancelled = false;
        setLoadState({ kind: 'loading' });

        if (!roomId) {
            setLoadState({ kind: 'missing' });
            return;
        }

        repositories.rooms
            .loadRoom(roomId)
            .then(document => {
                if (!cancelled) setLoadState(document ? { kind: 'ready', document } : { kind: 'missing' });
            })
            .catch(() => {
                if (!cancelled) setLoadState({ kind: 'missing' });
            });

        return () => {
            cancelled = true;
        };
    }, [roomId]);

    if (loadState.kind === 'loading') {
        return (
            <p role="status" className="py-24 text-center text-slate-500">
                견적을 불러오는 중이에요…
            </p>
        );
    }

    if (loadState.kind === 'missing') {
        return (
            <div className="mx-auto max-w-md px-4 py-24 text-center">
                <h1 className="text-xl font-bold text-slate-900">방을 찾을 수 없어요</h1>
                <p className="mt-2 text-sm text-slate-500">삭제되었거나 주소가 올바르지 않아요.</p>
                <Link to="/" className={buttonClass('primary', 'md', 'mt-6')}>
                    내 방 목록으로
                </Link>
            </div>
        );
    }

    return <ResultContent key={loadState.document.id} doc={loadState.document} />;
};

export default ResultPage;
