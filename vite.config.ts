// vite.config.ts
// 주요 기능: Vite(개발 서버·빌드), Tailwind CSS 플러그인, Vitest(단위 테스트) 설정
// 적용 개념: 빌드 도구 설정
// 상호작용 연계: package.json의 dev / build / test 스크립트가 이 설정을 사용함.
//               테스트는 화면 없이 순수 함수만 검사하므로 실행 환경은 node.

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [react(), tailwindcss()],
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
    },
});
