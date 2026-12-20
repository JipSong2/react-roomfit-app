// src/components/common/AppLayout.tsx
// 주요 기능: 모든 화면에 공통으로 보이는 상단 헤더(로고, 메뉴, 색 테마 선택)와 화면 영역
// 적용 개념: 레이아웃 라우트(Outlet), NavLink(현재 메뉴 강조), Tailwind CSS
// 상호작용 연계: App.tsx의 레이아웃 라우트로 사용되어, 아래 화면(pages/*)이 <Outlet /> 자리에 표시됨.
//               화면마다 필요한 너비·높이(예: 에디터는 전체 화면)는 각 페이지가 직접 정함.

import { NavLink, Outlet } from 'react-router-dom';
import ThemePicker from './ThemePicker';

// 현재 보고 있는 메뉴는 배경색으로 강조
const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
    [
        'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
        isActive
            ? 'bg-brand-100 text-brand-800'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    ].join(' ');

const AppLayout: React.FC = () => {
    return (
        <div className="flex min-h-screen flex-col">
            <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
                <div className="flex h-14 items-center gap-6 px-4 sm:px-6">
                    <NavLink to="/" className="text-lg font-bold tracking-tight text-brand-700">
                        RoomFit
                    </NavLink>

                    <nav aria-label="주 메뉴" className="flex items-center gap-1">
                        <NavLink to="/" end className={navLinkClass}>
                            내 방
                        </NavLink>
                        <NavLink to="/new" className={navLinkClass}>
                            새 방 만들기
                        </NavLink>
                    </nav>

                    <div className="ml-auto">
                        <ThemePicker />
                    </div>
                </div>
            </header>

            <main className="flex-1">
                <Outlet />
            </main>
        </div>
    );
};

export default AppLayout;
