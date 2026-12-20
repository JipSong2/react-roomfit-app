// src/components/common/TextField.tsx
// 주요 기능: 라벨, 입력칸, 단위, 안내/오류 문구가 함께 있는 입력 필드 (NumberField의 바탕이 되는 컴포넌트)
// 적용 개념: 제어 컴포넌트(value + onChange), useId(라벨-입력칸 연결), 접근성(aria-invalid, aria-describedby)
// 상호작용 연계: 방 이름, 가구 이름, (NumberField를 통해) 크기·가격 입력에 사용.
//               값의 검증은 이 컴포넌트가 하지 않고, 부모가 오류 문구(error)를 만들어 넘겨줌.

import { useId } from 'react';
import type { InputHTMLAttributes, Ref } from 'react';

export interface TextFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    unit?: string; // 입력칸 오른쪽에 붙는 단위 (예: 'cm', '원')
    error?: string | null; // 오류 문구 (있으면 빨간 테두리와 함께 표시)
    hint?: string; // 평소에 보여주는 안내 문구
    placeholder?: string;
    maxLength?: number;
    disabled?: boolean;
    inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode'];
    inputRef?: Ref<HTMLInputElement>; // 포커스를 주기 위한 참조
    onBlur?: () => void; // 입력칸에서 포커스가 빠질 때 (값을 확정하는 폼에서 사용)
    onEnter?: () => void; // Enter를 눌렀을 때
}

const TextField: React.FC<TextFieldProps> = ({
    label,
    value,
    onChange,
    unit,
    error,
    hint,
    placeholder,
    maxLength,
    disabled,
    inputMode,
    inputRef,
    onBlur,
    onEnter,
}) => {
    const id = useId();
    const messageId = `${id}-message`;
    const message = error ?? hint;

    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
                {label}
            </label>
            <div className="flex items-center gap-2">
                <input
                    id={id}
                    ref={inputRef}
                    type="text"
                    value={value}
                    onChange={event => onChange(event.target.value)}
                    onBlur={onBlur}
                    onKeyDown={event => {
                        if (event.key === 'Enter' && onEnter) {
                            event.preventDefault();
                            onEnter();
                        }
                    }}
                    inputMode={inputMode}
                    placeholder={placeholder}
                    maxLength={maxLength}
                    disabled={disabled}
                    autoComplete="off"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={message ? messageId : undefined}
                    className={[
                        'w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 disabled:bg-slate-100 disabled:text-slate-500',
                        error ? 'border-red-500' : 'border-slate-300 focus:border-brand-500',
                    ].join(' ')}
                />
                {unit && <span className="shrink-0 text-sm text-slate-500">{unit}</span>}
            </div>
            {message && (
                <p id={messageId} className={`mt-1 text-xs ${error ? 'text-red-600' : 'text-slate-500'}`}>
                    {message}
                </p>
            )}
        </div>
    );
};

export default TextField;
