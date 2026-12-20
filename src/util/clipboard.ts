// src/util/clipboard.ts
// 주요 기능: 텍스트를 클립보드에 복사 (성공하면 true, 실패하면 false)
// 적용 개념: Clipboard API(보안 컨텍스트에서만 동작) + 구형·http 환경을 위한 대체 방식(textarea + execCommand), 비동기 처리
// 상호작용 연계: 결과 화면의 '텍스트 복사'(7단계)가 구매 목록 문자열(domain/quoteExport.buildQuoteText)을 복사할 때 사용.

export const copyText = async (text: string): Promise<boolean> => {
    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // 권한이 없거나 막힌 경우 아래 대체 방식으로 다시 시도
    }

    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        textarea.remove();
        return copied;
    } catch {
        return false;
    }
};
