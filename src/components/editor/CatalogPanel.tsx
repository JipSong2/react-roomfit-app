// src/components/editor/CatalogPanel.tsx
// 주요 기능: 에디터 왼쪽 가구 카탈로그 - 카테고리 탭, 이름 검색, 가구 카드 목록, 내 가구 등록·수정·삭제
// 적용 개념: useState(탭·검색어·대화상자 상태), useMemo(필터링 결과 캐싱), Context(LibraryContext), 조건부 렌더링(빈 상태 안내)
// 상호작용 연계: 가구 카드를 누르면 부모(EditorScreen)가 넘긴 onAdd로 방에 추가하고, 카드를 캔버스로 끌면 onDragStart로 끌어다 놓기가 시작됨(9단계). 목록 걸러내기는 domain/catalog.ts의 filterCatalog.
//               FR-CAT-01(프리셋·탭·검색) / FR-CAT-02(즐겨찾기) / FR-CAT-03·04(내 가구 등록·수정·삭제)

import { useMemo, useState } from 'react';
import type { PointerEvent } from 'react';
import type { FurnitureType } from '../../types/domain';
import { filterCatalog } from '../../domain/catalog';
import type { CatalogTab } from '../../domain/catalog';
import { CATEGORY_LABELS } from '../../data/presets';
import { useLibrary } from '../../context/LibraryContext';
import type { CustomFurnitureValues } from '../../context/LibraryContext';
import { useToast } from '../../context/ToastContext';
import Button from '../common/Button';
import ConfirmModal from '../common/ConfirmModal';
import CustomFurnitureForm from './CustomFurnitureForm';
import FurnitureCard from './FurnitureCard';

const TABS: { key: CatalogTab; label: string }[] = [
    { key: 'all', label: '전체' },
    { key: 'favorites', label: '즐겨찾기' },
    { key: 'custom', label: CATEGORY_LABELS.custom },
    { key: 'bedroom', label: CATEGORY_LABELS.bedroom },
    { key: 'living', label: CATEGORY_LABELS.living },
    { key: 'dining', label: CATEGORY_LABELS.dining },
    { key: 'office', label: CATEGORY_LABELS.office },
    { key: 'storage', label: CATEGORY_LABELS.storage },
    { key: 'etc', label: CATEGORY_LABELS.etc },
];

// 대화상자 상태: 닫힘 / 새로 등록 / 수정
type FormState = { mode: 'closed' } | { mode: 'new' } | { mode: 'edit'; target: FurnitureType };

interface CatalogPanelProps {
    onAdd: (type: FurnitureType) => void;
    onDragStart: (event: PointerEvent<HTMLElement>, type: FurnitureType) => void;
}

const CatalogPanel: React.FC<CatalogPanelProps> = ({ onAdd, onDragStart }) => {
    const { allTypes, favoriteTypeIds, addCustomType, updateCustomType, deleteCustomType, toggleFavorite } = useLibrary();
    const { showToast } = useToast();

    const [tab, setTab] = useState<CatalogTab>('all');
    const [query, setQuery] = useState('');
    const [form, setForm] = useState<FormState>({ mode: 'closed' });
    const [deleteTarget, setDeleteTarget] = useState<FurnitureType | null>(null);

    const visibleTypes = useMemo(
        () => filterCatalog(allTypes, tab, query, favoriteTypeIds),
        [allTypes, tab, query, favoriteTypeIds]
    );

    const handleSubmitForm = (values: CustomFurnitureValues) => {
        if (form.mode === 'edit') {
            updateCustomType(form.target.id, values);
            showToast('가구를 수정했어요. 이미 놓은 가구는 바뀌지 않아요.', 'success');
        } else {
            if (!addCustomType(values)) return; // 한도를 넘으면 안내 후 대화상자를 그대로 둠
            showToast(`"${values.name}" 가구를 등록했어요.`, 'success');
            setTab('custom'); // 등록한 가구가 바로 보이도록
            setQuery('');
        }
        setForm({ mode: 'closed' });
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget) return;
        deleteCustomType(deleteTarget.id);
        showToast(`"${deleteTarget.name}" 가구를 삭제했어요.`, 'success');
        setDeleteTarget(null);
    };

    // 빈 목록일 때 상황에 맞는 안내
    const emptyMessage =
        query.trim() !== ''
            ? '검색 결과가 없어요.'
            : tab === 'favorites'
              ? '★을 눌러 자주 쓰는 가구를 즐겨찾기에 모아 보세요.'
              : tab === 'custom'
                ? '아직 등록한 가구가 없어요. 아래 버튼으로 나만의 가구를 등록해 보세요.'
                : '표시할 가구가 없어요.';

    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="space-y-3 p-3">
                <h2 className="text-sm font-bold text-slate-900">가구 카탈로그</h2>

                <input
                    type="search"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder="가구 이름 검색"
                    aria-label="가구 이름 검색"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm placeholder:text-slate-400 focus:border-brand-500"
                />

                <div role="group" aria-label="카테고리" className="flex flex-wrap gap-1">
                    {TABS.map(({ key, label }) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={tab === key}
                            onClick={() => setTab(key)}
                            className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                                tab === key ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <p className="text-xs text-slate-500" aria-live="polite">
                    {visibleTypes.length}개 · 카드를 누르거나 방으로 끌어다 놓을 수 있어요
                </p>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
                {visibleTypes.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
                        {emptyMessage}
                    </p>
                ) : (
                    <ul className="space-y-1.5">
                        {visibleTypes.map(type => (
                            <FurnitureCard
                                key={type.id}
                                type={type}
                                isFavorite={favoriteTypeIds.has(type.id)}
                                onAdd={onAdd}
                                onDragStart={onDragStart}
                                onToggleFavorite={toggleFavorite}
                                onEdit={type.isPreset ? undefined : target => setForm({ mode: 'edit', target })}
                                onDelete={type.isPreset ? undefined : setDeleteTarget}
                            />
                        ))}
                    </ul>
                )}
            </div>

            <div className="border-t border-slate-200 p-3">
                <Button className="w-full" onClick={() => setForm({ mode: 'new' })}>
                    + 내 가구 등록
                </Button>
            </div>

            {/* 열 때만 렌더링해서, 열 때마다 입력값이 새로 시작되고 닫으면 포커스가 원래 자리로 돌아감 */}
            {form.mode !== 'closed' && (
                <CustomFurnitureForm
                    initial={form.mode === 'edit' ? form.target : null}
                    onSubmit={handleSubmitForm}
                    onClose={() => setForm({ mode: 'closed' })}
                />
            )}

            <ConfirmModal
                isOpen={deleteTarget !== null}
                title="내 가구를 삭제할까요?"
                message={
                    <>
                        <strong className="text-slate-900">{deleteTarget?.name}</strong>을(를) 카탈로그에서 지워요. 이미 방에 놓은
                        가구는 그대로 남아요.
                    </>
                }
                confirmLabel="삭제"
                danger
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </div>
    );
};

export default CatalogPanel;
