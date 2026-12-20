// src/domain/quoteExport.ts
// 주요 기능: 견적(구매 목록)을 CSV 문자열과 복사용 텍스트로 만들기
// 적용 개념: 순수 함수, 문자열 처리, CSV 이스케이프
// 상호작용 연계: 결과 화면의 'CSV 저장'·'텍스트 복사' 버튼이 사용. 파일 저장(Blob)과 BOM 붙이기는 util/download.ts가 담당.
//
// [CSV 규칙 - 프로젝트_설계서.md 12.5]
//   - 줄바꿈 \r\n, 쉼표·큰따옴표·줄바꿈이 들어간 값은 큰따옴표로 감싸고 내부 " 는 "" 로 바꿈
//   - BOM은 여기서 붙이지 않음 (엑셀에서 한글이 깨지지 않게 다운로드할 때 붙임)
//   - 보안: 엑셀이 수식으로 실행하지 않도록, 품목 이름이 = + - @ 로 시작하면 앞에 ' 를 붙임 (CSV 수식 삽입 방지)

import type { QuoteLine } from './pricing';

const won = (value: number): string => `${value.toLocaleString('ko-KR')}원`;

// 엑셀이 '=SUM(...)' 같은 입력을 수식으로 해석하지 않도록 앞에 ' 를 붙임
const neutralizeFormula = (text: string): string =>
    /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;

// CSV 한 칸의 값을 안전하게 만듦
const escapeCsv = (text: string): string =>
    /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;

// 사용 예시
//   품목,단가(원),수량,소계(원)
//   싱글 침대,250000,1,250000
//   "책상, 큰 것",190000,2,380000
//   합계,,,630000
export const buildQuoteCsv = (lines: QuoteLine[], total: number): string => {
    const rows = [
        '품목,단가(원),수량,소계(원)',
        ...lines.map(line =>
            [
                escapeCsv(neutralizeFormula(line.name)),
                line.unitPrice,
                line.quantity,
                line.subtotal,
            ].join(',')
        ),
        `합계,,,${total}`,
    ];
    return rows.join('\r\n');
};

// 클립보드 복사용 텍스트
//   [내 원룸] 구매 목록
//   - 싱글 침대 × 1 = 250,000원
//   합계: 250,000원
export const buildQuoteText = (roomName: string, lines: QuoteLine[], total: number): string => {
    const body =
        lines.length === 0
            ? ['- (배치된 가구가 없어요)']
            : lines.map(line => `- ${line.name} × ${line.quantity} = ${won(line.subtotal)}`);

    return [`[${roomName}] 구매 목록`, ...body, `합계: ${won(total)}`].join('\n');
};
