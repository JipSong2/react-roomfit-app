// src/main.tsx
// 주요 기능: 애플리케이션 시작점 (React 앱을 #root에 연결)
// 적용 개념: React 18+ createRoot, StrictMode
// 상호작용 연계: App.tsx를 렌더링함. 이후 단계에서 Provider(설정, 라이브러리, 토스트)를 이곳이나 App.tsx에서 감쌀 예정.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>
);
