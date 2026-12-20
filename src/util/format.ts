// src/util/format.ts
// 주요 기능: 화면에 보여줄 숫자·날짜 문자열 만들기 (가격, 퍼센트, 날짜·시간)
// 적용 개념: 유틸 함수, Intl.NumberFormat
// 상호작용 연계: 방 카드, 견적 패널, 결과 화면, 저장 상태 표시에서 사용.

const numberFormatter = new Intl.NumberFormat('ko-KR');

const pad2 = (value: number): string => String(value).padStart(2, '0');

// 1234000 -> '1,234,000원'
export const formatWon = (value: number): string => `${numberFormatter.format(value)}원`;

// 23.4 -> '23.4%'  (소수 첫째 자리까지 항상 표시: 24 -> '24.0%')
export const formatPercent = (value: number): string => `${value.toFixed(1)}%`;

// ISO 문자열 -> '12/10 14:32' (사용자 컴퓨터의 시간대 기준). 올바르지 않은 값은 빈 문자열
export const formatDateTime = (iso: string): string => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return `${pad2(date.getMonth() + 1)}/${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};

// ISO 문자열 -> '14:32' ("저장됨 14:32" 표시용). 올바르지 않은 값은 빈 문자열
export const formatTime = (iso: string): string => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};
