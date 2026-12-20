// src/components/common/PlaceholderPage.tsx
// 주요 기능: 아직 구현되지 않은 화면에 임시로 보여주는 안내 (화면 이름, 구현 예정 단계, 이동 링크)
// 적용 개념: Props 전달, children, Tailwind CSS
// 상호작용 연계: 4개 페이지(pages/*)가 각 단계에서 실제 화면으로 교체될 때까지 사용함.
//               모든 페이지가 완성되면(마지막 단계) 이 파일은 삭제함.

import type { ReactNode } from 'react';

interface PlaceholderPageProps {
    title: string; // 화면 이름
    path: string; // 이 화면의 주소 (예: '/new')
    stage: string; // 구현 예정 단계 (예: '3단계')
    description: string; // 이 화면에서 하게 될 일
    children?: ReactNode; // 임시 이동 링크 등
}

const PlaceholderPage: React.FC<PlaceholderPageProps> = ({
    title,
    path,
    stage,
    description,
    children,
}) => {
    return (
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
            <p className="text-sm font-medium text-brand-700">{stage}에 구현 예정</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{title}</h1>
            <p className="mt-1 font-mono text-sm text-slate-500">{path}</p>
            <p className="mt-4 text-slate-600">{description}</p>
            {children && <div className="mt-6 flex flex-wrap gap-2">{children}</div>}
        </div>
    );
};

export default PlaceholderPage;
