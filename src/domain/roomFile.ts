// src/domain/roomFile.ts
// 주요 기능: 방 문서를 JSON 파일 내용으로 바꾸고(내보내기), JSON 파일 내용을 검증해서 방 문서로 읽고(불러오기), 불러온 방에 새 ID·시각 부여
// 적용 개념: 순수 함수, JSON 직렬화/파싱, 판별 유니온(ParseResult), 외부 데이터는 항상 검증 (원칙 P-8)
// 상호작용 연계: 결과 화면·에디터의 'JSON 저장'(FR-SAV-03)과 방 목록의 'JSON 불러오기'(FR-SAV-04)가 사용. 실제 파일 읽기·쓰기는 화면과 util/download.ts가 하고,
//               이 파일은 문자열만 다룸. 검증은 schema.parseRoomDocument(형식·범위·배치 규칙·버전)가 하므로 잘못된 파일은 어떤 항목이 문제인지 알려 주고 아무것도 추가하지 않음.

import type { RoomDocument } from '../types/domain';
import { parseRoomDocument } from './schema';
import type { ParseResult } from './schema';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 불러올 파일의 최대 크기 (방 문서는 보통 수십 KB라 넉넉한 상한)

// 사람이 열어 봐도 읽기 쉽게 들여쓰기 2칸
export const serializeRoom = (doc: RoomDocument): string => JSON.stringify(doc, null, 2);

// 사용 예시: parseRoomFile(await file.text())
export const parseRoomFile = (text: string): ParseResult<RoomDocument> => {
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        return { ok: false, errors: ['JSON 형식이 아니에요.'] };
    }
    return parseRoomDocument(raw);
};

// 불러온 방은 기존 방을 덮어쓰지 않도록 새 ID와 현재 시각을 부여함 (가구·구역·문의 ID는 방 안에서만 유일하면 되므로 그대로 둠)
export const prepareImportedRoom = (doc: RoomDocument, newId: string, nowIso: string): RoomDocument => ({
    ...doc,
    id: newId,
    createdAt: nowIso,
    updatedAt: nowIso,
});
