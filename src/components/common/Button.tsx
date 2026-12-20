// src/components/common/Button.tsx
// 주요 기능: 앱 전체에서 같은 모양으로 쓰는 버튼 (종류: 주요/보조/위험/위험 윤곽/투명, 크기: 작게/보통)
// 적용 개념: 컴포넌트 재사용, Props 확장(ButtonHTMLAttributes), Tailwind CSS
// 상호작용 연계: 모든 화면의 버튼이 사용. 링크(<Link>)를 버튼처럼 보이게 하고 싶을 땐 buttonClass()로 같은 클래스를 얻어 씀.

import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'ghost';
export type ButtonSize = 'sm' | 'md';

const BASE =
    'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:cursor-not-allowed';

const VARIANTS: Record<ButtonVariant, string> = {
    primary: 'bg-brand-600 text-white hover:brightness-90 disabled:bg-slate-300',
    secondary:
        'border border-slate-300 bg-white text-slate-700 hover:border-brand-500 hover:text-brand-700 disabled:opacity-50 disabled:hover:border-slate-300 disabled:hover:text-slate-700',
    danger: 'bg-red-600 text-white hover:brightness-90 disabled:bg-slate-300',
    // 삭제처럼 되돌리기 어려운 동작: 흰 바탕에 빨간 테두리·글씨로 눈에 띄게 (누르면 연한 빨강으로 채워짐)
    'danger-outline':
        'border border-red-400 bg-white font-semibold text-red-600 hover:border-red-600 hover:bg-red-50 disabled:opacity-50',
    ghost: 'text-slate-600 hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-transparent',
};

const SIZES: Record<ButtonSize, string> = {
    sm: 'px-2.5 py-1 text-xs',
    md: 'px-3.5 py-2 text-sm',
};

// 사용 예시: <Link to="/new" className={buttonClass('primary')}>새 방 만들기</Link>
export const buttonClass = (
    variant: ButtonVariant = 'secondary',
    size: ButtonSize = 'md',
    extra = ''
): string => [BASE, VARIANTS[variant], SIZES[size], extra].filter(Boolean).join(' ');

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
}

const Button: React.FC<ButtonProps> = ({
    variant = 'secondary',
    size = 'md',
    className,
    type = 'button', // 폼 안에서 실수로 제출되지 않도록 기본은 'button'
    ...rest
}) => <button type={type} className={buttonClass(variant, size, className)} {...rest} />;

export default Button;
