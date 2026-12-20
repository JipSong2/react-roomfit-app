// src/App.tsx
// 주요 기능: 라우팅 구성 (react-router-dom) - 4개 화면과 공통 레이아웃 연결, 앱 전체에서 쓰는 토스트 알림 준비
// 적용 개념: BrowserRouter, Routes/Route, 레이아웃 라우트(Outlet), Navigate, Context Provider
// 상호작용 연계: ToastProvider가 모든 화면을 감싸서 어디서든 알림을 띄울 수 있게 하고,
//               SettingsProvider(에디터 설정)와 LibraryProvider(사용자 지정 가구·즐겨찾기)는 저장소에서 읽어 와서 앱 전체가 공유함.
//               AppLayout(상단 헤더 + 화면 영역)이 모든 화면을 감싸고, 경로에 따라 아래 화면을 전환함.
//               정의되지 않은 경로는 방 목록('/')으로 이동.
//
//   /                  방 목록        (3단계)
//   /new               방 만들기      (3단계)
//   /editor/:roomId    에디터         (4단계~, 5·6·8단계에서 기능 추가)
//   /result/:roomId    견적·내보내기  (7단계)

import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/common/AppLayout';
import { LibraryProvider } from './context/LibraryContext';
import { SettingsProvider } from './context/SettingsContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { isStoragePersistent } from './storage';
import RoomListPage from './pages/RoomListPage';
import NewRoomPage from './pages/NewRoomPage';
import EditorPage from './pages/EditorPage';
import ResultPage from './pages/ResultPage';

// 브라우저가 저장을 막아 메모리 저장소로 대체된 경우, 앱을 열 때 한 번만 알려 줌 (FR-SAV-06)
let storageNoticeShown = false;

const StorageNotice: React.FC = () => {
    const { showToast } = useToast();

    useEffect(() => {
        if (isStoragePersistent || storageNoticeShown) return;
        storageNoticeShown = true;
        showToast('이 브라우저에서는 저장할 수 없어서, 새로고침하면 만든 방이 사라져요.', 'error');
    }, [showToast]);

    return null;
};

function App() {
    return (
        <ToastProvider>
            <StorageNotice />
            <SettingsProvider>
                <LibraryProvider>
                    <BrowserRouter>
                        <Routes>
                            <Route element={<AppLayout />}>
                                <Route path="/" element={<RoomListPage />} />
                                <Route path="/new" element={<NewRoomPage />} />
                                <Route path="/editor/:roomId" element={<EditorPage />} />
                                <Route path="/result/:roomId" element={<ResultPage />} />
                                {/* 정의되지 않은 경로는 방 목록으로 이동 */}
                                <Route path="*" element={<Navigate to="/" replace />} />
                            </Route>
                        </Routes>
                    </BrowserRouter>
                </LibraryProvider>
            </SettingsProvider>
        </ToastProvider>
    );
}

export default App;
