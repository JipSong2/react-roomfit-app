// src/components/common/SelectField.tsx
// 주요 기능: 라벨이 붙은 선택 상자 (종류, 벽 방향, 경첩 위치 등 몇 가지 중 하나를 고르는 입력)
// 적용 개념: 제어 컴포넌트(value + onChange), useId(라벨-입력 연결), 제네릭 문자열 값
// 상호작용 연계: 방 설정 패널의 구역 종류, 문·창문의 종류·벽·경첩 선택에 사용.

import { useId } from 'react';

interface SelectFieldProps<T extends string> {
    label: string;
    value: T;
    onChange: (value: T) => void;
    options: { value: T; label: string }[];
}

function SelectField<T extends string>({ label, value, onChange, options }: SelectFieldProps<T>) {
    const id = useId();

    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
                {label}
            </label>
            <select
                id={id}
                value={value}
                onChange={event => onChange(event.target.value as T)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 focus:border-brand-500"
            >
                {options.map(option => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </div>
    );
}

export default SelectField;
