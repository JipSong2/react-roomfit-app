// src/components/list/RoomCard.tsx
// 주요 기능: 방 목록의 카드 하나 - 미리보기, 이름, 크기, 가구 수, 총 가격, 수정 시각, 열기·이름 변경·복제·삭제 버튼
// 적용 개념: Props로 데이터와 이벤트 처리 함수 전달, 파생 값 계산(summarizeDocument), React Router Link
// 상호작용 연계: RoomListPage가 방마다 하나씩 그림. 버튼을 누르면 어떤 방인지(doc)를 넘겨서 부모가 처리함.

import { Link } from 'react-router-dom';
import type { RoomDocument } from '../../types/domain';
import { summarizeDocument } from '../../domain/schema';
import { formatDateTime, formatWon } from '../../util/format';
import Button, { buttonClass } from '../common/Button';
import RoomPreview from '../scene/RoomPreview';

interface RoomCardProps {
    doc: RoomDocument;
    onRename: (doc: RoomDocument) => void;
    onDuplicate: (doc: RoomDocument) => void;
    onDelete: (doc: RoomDocument) => void;
}

const RoomCard: React.FC<RoomCardProps> = ({ doc, onRename, onDuplicate, onDelete }) => {
    const summary = summarizeDocument(doc);

    return (
        <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {/* 미리보기를 눌러도 열림. 같은 동작의 '열기' 버튼이 아래에 있으므로 키보드 이동에서는 건너뜀 */}
            <Link to={`/editor/${doc.id}`} tabIndex={-1} aria-hidden="true" className="block bg-slate-50 p-3">
                <RoomPreview room={doc.room} items={doc.items} ariaLabel={`${doc.name} 미리보기`} className="h-40 w-full" />
            </Link>

            <div className="flex flex-1 flex-col p-4">
                <h2 className="truncate text-base font-bold text-slate-900" title={doc.name}>
                    {doc.name}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                    {summary.width}×{summary.depth} cm · 가구 {summary.itemCount}개
                </p>
                <p className="mt-0.5 text-sm font-medium text-slate-800">{formatWon(summary.totalPrice)}</p>
                <p className="mt-0.5 text-xs text-slate-500">수정 {formatDateTime(summary.updatedAt)}</p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                    <Link to={`/editor/${doc.id}`} className={buttonClass('primary', 'sm')}>
                        열기
                    </Link>
                    <Button size="sm" onClick={() => onRename(doc)}>
                        이름 변경
                    </Button>
                    <Button size="sm" onClick={() => onDuplicate(doc)}>
                        복제
                    </Button>
                    {/* 삭제는 되돌릴 수 없는 동작이라 빨간 테두리·글씨와 휴지통 아이콘으로 눈에 띄게 (누르면 확인 대화상자가 먼저 뜸) */}
                    <Button size="sm" variant="danger-outline" onClick={() => onDelete(doc)} aria-label={`${doc.name} 삭제`}>
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
                        </svg>
                        삭제
                    </Button>
                </div>
            </div>
        </article>
    );
};

export default RoomCard;
