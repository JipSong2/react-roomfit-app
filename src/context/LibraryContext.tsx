// src/context/LibraryContext.tsx
// 주요 기능: 가구 카탈로그(프리셋 + 사용자 지정 가구)와 즐겨찾기를 앱 전체에서 쓰고, 바꾸면 저장하는 Context
// 적용 개념: Context + useState, useRef(최신 값), useMemo(파생 목록), 비동기 불러오기, 불변 갱신
// 상호작용 연계: 에디터의 카탈로그 패널이 목록을 보여주고, 사용자 지정 가구 등록·수정·삭제, 즐겨찾기 토글을 호출함. (FR-CAT-02·03·04, FR-SAV-07)
//               사용자 지정 가구를 고치거나 지워도 '이미 방에 놓인 가구'는 영향이 없음 (놓을 때 복사본을 가지기 때문).
//               삭제하면 즐겨찾기에서도 함께 제거함. 사용자 지정 가구는 최대 100개.
//
// 불러오기가 끝나기 전에는 화면을 보여주지 않음 (SettingsContext와 같은 이유)

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { FurnitureType, Library } from '../types/domain';
import { MAX_CUSTOM_TYPES } from '../domain/constants';
import { createEmptyLibrary } from '../domain/schema';
import { PRESETS } from '../data/presets';
import { repositories } from '../storage';
import { getSaveFailureMessage } from '../storage/messages';
import { createId } from '../util/id';
import { useToast } from './ToastContext';

// 사용자 지정 가구로 등록·수정할 때 넘기는 값 (id, 카테고리, 프리셋 여부는 이 Context가 정함)
export type CustomFurnitureValues = Pick<FurnitureType, 'name' | 'width' | 'depth' | 'price' | 'color' | 'allowOverlap'>;

interface LibraryContextValue {
    customTypes: FurnitureType[];
    favoriteTypeIds: ReadonlySet<string>;
    allTypes: FurnitureType[]; // 프리셋 + 사용자 지정 가구 (카탈로그에 보이는 순서)
    addCustomType: (values: CustomFurnitureValues) => boolean; // 한도(100개)를 넘으면 false
    updateCustomType: (id: string, values: CustomFurnitureValues) => void;
    deleteCustomType: (id: string) => void;
    toggleFavorite: (id: string) => void;
}

const LibraryContext = createContext<LibraryContextValue | undefined>(undefined);

export const LibraryProvider = ({ children }: { children: ReactNode }) => {
    const { showToast } = useToast();
    const [library, setLibrary] = useState<Library>(createEmptyLibrary);
    const [isReady, setIsReady] = useState(false);
    const latest = useRef(library);

    useEffect(() => {
        let cancelled = false;

        repositories.library
            .load()
            .then(loaded => {
                if (cancelled) return;
                latest.current = loaded;
                setLibrary(loaded);
            })
            .catch(() => undefined)
            .finally(() => {
                if (!cancelled) setIsReady(true);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    // 새 라이브러리를 화면에 반영하고 저장 (실패하면 안내)
    const commitLibrary = useCallback(
        (next: Library) => {
            latest.current = next;
            setLibrary(next);

            void repositories.library.save(next).then(result => {
                if (!result.ok) showToast(getSaveFailureMessage(result.reason), 'error');
            });
        },
        [showToast]
    );

    const addCustomType = useCallback(
        (values: CustomFurnitureValues): boolean => {
            const current = latest.current;
            if (current.customTypes.length >= MAX_CUSTOM_TYPES) {
                showToast(`사용자 지정 가구는 ${MAX_CUSTOM_TYPES}개까지 등록할 수 있어요.`, 'error');
                return false;
            }

            const created: FurnitureType = { ...values, id: createId(), category: 'custom', isPreset: false };
            commitLibrary({ ...current, customTypes: [...current.customTypes, created] });
            return true;
        },
        [commitLibrary, showToast]
    );

    const updateCustomType = useCallback(
        (id: string, values: CustomFurnitureValues) => {
            const current = latest.current;
            commitLibrary({
                ...current,
                customTypes: current.customTypes.map(type => (type.id === id ? { ...type, ...values } : type)),
            });
        },
        [commitLibrary]
    );

    const deleteCustomType = useCallback(
        (id: string) => {
            const current = latest.current;
            commitLibrary({
                ...current,
                customTypes: current.customTypes.filter(type => type.id !== id),
                favoriteTypeIds: current.favoriteTypeIds.filter(favoriteId => favoriteId !== id),
            });
        },
        [commitLibrary]
    );

    const toggleFavorite = useCallback(
        (id: string) => {
            const current = latest.current;
            const favoriteTypeIds = current.favoriteTypeIds.includes(id)
                ? current.favoriteTypeIds.filter(favoriteId => favoriteId !== id)
                : [...current.favoriteTypeIds, id];
            commitLibrary({ ...current, favoriteTypeIds });
        },
        [commitLibrary]
    );

    const value = useMemo<LibraryContextValue>(
        () => ({
            customTypes: library.customTypes,
            favoriteTypeIds: new Set(library.favoriteTypeIds),
            allTypes: [...PRESETS, ...library.customTypes],
            addCustomType,
            updateCustomType,
            deleteCustomType,
            toggleFavorite,
        }),
        [library, addCustomType, updateCustomType, deleteCustomType, toggleFavorite]
    );

    return (
        <LibraryContext.Provider value={value}>
            {isReady ? (
                children
            ) : (
                <p role="status" className="p-8 text-center text-slate-500">
                    불러오는 중이에요…
                </p>
            )}
        </LibraryContext.Provider>
    );
};

export const useLibrary = (): LibraryContextValue => {
    const context = useContext(LibraryContext);
    if (!context) {
        throw new Error('useLibrary는 LibraryProvider 안에서만 사용할 수 있어요.');
    }
    return context;
};
