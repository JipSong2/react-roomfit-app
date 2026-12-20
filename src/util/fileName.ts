// src/util/fileName.ts
// 주요 기능: 내려받을 파일 이름 만들기 - 방 이름에서 파일명에 쓸 수 없는 문자를 바꾸고 '<방이름>_<덧붙임>.<확장자>' 형태로 만듦
// 적용 개념: 순수 함수, 정규식, 문자열 정리
// 상호작용 연계: 구매 목록 CSV(7단계, '<방이름>_견적.csv'), PNG(8단계, '<방이름>_YYYYMMDD.png'), JSON(8단계, '<방이름>.roomfit.json') 내보내기에서 사용. (설계서 12.3~12.5)
//               윈도우·맥에서 파일명으로 쓸 수 없는 문자 \ / : * ? " < > | 는 '_'로 바꿈.

const MAX_BASE_LENGTH = 50;
const FALLBACK_NAME = '방';

// 사용 예시: sanitizeFileName('내 방: 1/2') -> '내 방_ 1_2'
export const sanitizeFileName = (name: string): string => {
    const cleaned = name
        // eslint-disable-next-line no-control-regex
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
        .trim()
        .replace(/[. ]+$/, ''); // 윈도우는 이름 끝의 점·공백을 허용하지 않음

    const shortened = cleaned.slice(0, MAX_BASE_LENGTH).trimEnd();
    return shortened === '' ? FALLBACK_NAME : shortened;
};

// 사용 예시: makeFileName('내 원룸', '견적', 'csv') -> '내 원룸_견적.csv'
export const makeFileName = (roomName: string, suffix: string, extension: string): string =>
    `${sanitizeFileName(roomName)}_${suffix}.${extension}`;

// 사용 예시: makeRoomJsonFileName('내 원룸') -> '내 원룸.roomfit.json'
export const makeRoomJsonFileName = (roomName: string): string => `${sanitizeFileName(roomName)}.roomfit.json`;

// PNG 파일 이름에 붙이는 날짜 (사용자 컴퓨터의 날짜 기준). 사용 예시: formatDateStamp(new Date(2026, 11, 14)) -> '20261214'
export const formatDateStamp = (date: Date): string => {
    const pad = (value: number): string => String(value).padStart(2, '0');
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
};
