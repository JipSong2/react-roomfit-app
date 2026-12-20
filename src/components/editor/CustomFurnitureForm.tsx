// src/components/editor/CustomFurnitureForm.tsx
// 주요 기능: 사용자 지정 가구를 등록하거나 수정하는 대화상자 (이름, 가로·세로, 가격, 색, 깔개 여부)
// 적용 개념: 제어 컴포넌트 폼, 입력 검증(util/furnitureInput), '건드린 칸에만 오류 표시' 처리, Modal 재사용
// 상호작용 연계: CatalogPanel이 열 때만 렌더링해서 매번 새 입력값으로 시작함. 올바른 값으로 저장하면 onSubmit으로 넘기고,
//               등록·수정은 LibraryContext가 처리함. 수정해도 이미 방에 놓인 가구는 바뀌지 않음. (FR-CAT-03·04)

import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { FurnitureType } from '../../types/domain';
import { FURNITURE_NAME_MAX } from '../../domain/constants';
import type { CustomFurnitureValues } from '../../context/LibraryContext';
import { validateFurnitureForm } from '../../util/furnitureInput';
import Button from '../common/Button';
import Modal from '../common/Modal';
import NumberField from '../common/NumberField';
import TextField from '../common/TextField';

interface CustomFurnitureFormProps {
    initial: FurnitureType | null; // 수정할 가구 (null이면 새로 등록)
    onSubmit: (values: CustomFurnitureValues) => void;
    onClose: () => void;
}

type FieldName = 'name' | 'width' | 'depth' | 'price';

const CustomFurnitureForm: React.FC<CustomFurnitureFormProps> = ({ initial, onSubmit, onClose }) => {
    const [name, setName] = useState(initial?.name ?? '');
    const [widthText, setWidthText] = useState(String(initial?.width ?? 100));
    const [depthText, setDepthText] = useState(String(initial?.depth ?? 100));
    const [priceText, setPriceText] = useState(String(initial?.price ?? 0));
    const [color, setColor] = useState(initial?.color ?? '#93c5fd');
    const [allowOverlap, setAllowOverlap] = useState(initial?.allowOverlap ?? false);

    // 입력을 건드린 칸(또는 저장을 시도한 뒤 모든 칸)에만 오류를 보여줌 -> 처음 열었을 때 빨간 글씨로 가득 차지 않게
    const [touched, setTouched] = useState<Set<FieldName>>(new Set());
    const [submitted, setSubmitted] = useState(false);

    const nameRef = useRef<HTMLInputElement>(null);
    const formId = useId();

    const { errors, value } = validateFurnitureForm({ name, widthText, depthText, priceText, color });
    const errorFor = (field: FieldName): string | null =>
        (submitted || touched.has(field)) && errors[field] ? errors[field] : null;

    const touch = (field: FieldName) => setTouched(previous => new Set(previous).add(field));

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        setSubmitted(true);
        if (value) onSubmit({ ...value, allowOverlap });
    };

    return (
        <Modal
            isOpen
            title={initial ? '내 가구 수정' : '내 가구 등록'}
            onClose={onClose}
            initialFocusRef={nameRef}
            footer={
                <>
                    <Button onClick={onClose}>취소</Button>
                    <Button type="submit" form={formId} variant="primary">
                        {initial ? '저장' : '등록'}
                    </Button>
                </>
            }
        >
            <form id={formId} onSubmit={handleSubmit} className="space-y-4" noValidate>
                <TextField
                    label="이름"
                    value={name}
                    onChange={value => {
                        setName(value);
                        touch('name');
                    }}
                    maxLength={FURNITURE_NAME_MAX}
                    error={errorFor('name')}
                    inputRef={nameRef}
                />

                <div className="grid grid-cols-2 gap-3">
                    <NumberField
                        label="가로"
                        unit="cm"
                        value={widthText}
                        onChange={value => {
                            setWidthText(value);
                            touch('width');
                        }}
                        error={errorFor('width')}
                    />
                    <NumberField
                        label="세로"
                        unit="cm"
                        value={depthText}
                        onChange={value => {
                            setDepthText(value);
                            touch('depth');
                        }}
                        error={errorFor('depth')}
                    />
                </div>

                <NumberField
                    label="가격"
                    unit="원"
                    value={priceText}
                    onChange={value => {
                        setPriceText(value);
                        touch('price');
                    }}
                    error={errorFor('price')}
                />

                <div className="flex items-center gap-3">
                    <label htmlFor={`${formId}-color`} className="text-sm font-medium text-slate-700">
                        색
                    </label>
                    <input
                        id={`${formId}-color`}
                        type="color"
                        value={color}
                        onChange={event => setColor(event.target.value)}
                        className="h-9 w-14 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    />
                </div>

                <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
                    <input
                        type="checkbox"
                        checked={allowOverlap}
                        onChange={event => setAllowOverlap(event.target.checked)}
                        className="mt-0.5"
                    />
                    <span>
                        다른 가구 아래에 깔 수 있어요
                        <span className="block text-xs text-slate-500">러그처럼 위에 다른 가구를 올려도 되는 가구예요.</span>
                    </span>
                </label>

                {initial && (
                    <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-500">
                        이미 방에 놓은 가구는 바뀌지 않아요. 앞으로 새로 놓는 가구에만 적용돼요.
                    </p>
                )}
            </form>
        </Modal>
    );
};

export default CustomFurnitureForm;
