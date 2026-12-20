// src/util/roomInput.ts
// 주요 기능: 방 만들기·이름 변경 폼에서 쓰는 입력 검증(이름, 크기)과 '복사본' 이름 만들기
// 적용 개념: 입력 검증 함수 (오류가 있으면 안내 문구, 없으면 null), 문자열 처리
// 상호작용 연계: NewRoomPage(방 만들기), RenameRoomModal(이름 변경), RoomListPage(복제)에서 같은 규칙을 공유함.
//               범위 값은 domain/constants.ts의 상수를 사용 (명세서 FR-ROOM-01: 이름 1~30자, 가로·세로 100~2000cm 정수).

import { ROOM_MAX, ROOM_MIN, ROOM_NAME_MAX } from '../domain/constants';

// 방 이름 검증: 공백만 있거나 너무 길면 안내 문구, 올바르면 null
export const validateRoomName = (name: string): string | null => {
    if (name.trim().length === 0) return '방 이름을 입력해 주세요.';
    if (name.trim().length > ROOM_NAME_MAX) return `방 이름은 ${ROOM_NAME_MAX}자 이하로 입력해 주세요.`;
    return null;
};

// 방 가로·세로 검증. value는 parseInteger의 결과 (숫자가 아니면 null)
// 사용 예시: validateRoomSize(parseInteger('50'), '가로') -> '방 가로는 100~2000cm 사이의 정수로 입력해 주세요.'
export const validateRoomSize = (value: number | null, label: '가로' | '세로'): string | null => {
    if (value === null) return `방 ${label}를 숫자로 입력해 주세요.`;
    if (value < ROOM_MIN || value > ROOM_MAX) {
        return `방 ${label}는 ${ROOM_MIN}~${ROOM_MAX}cm 사이의 정수로 입력해 주세요.`;
    }
    return null;
};

const COPY_SUFFIX = ' (복사본)';

// 복제할 방의 이름: '내 방' -> '내 방 (복사본)'. 30자를 넘으면 원래 이름 부분을 잘라서 30자 안에 맞춤
export const buildCopyName = (name: string): string => {
    const maxBaseLength = ROOM_NAME_MAX - COPY_SUFFIX.length;
    const base = name.length > maxBaseLength ? name.slice(0, maxBaseLength).trimEnd() : name;
    return base + COPY_SUFFIX;
};
