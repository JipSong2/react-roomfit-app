// src/storage/messages.ts
// 주요 기능: 저장 실패 이유(SaveResult의 reason)를 사용자에게 보여줄 한국어 문구로 바꾸기
// 적용 개념: Record 타입(모든 이유에 문구가 있는지 컴파일러가 확인)
// 상호작용 연계: 방 만들기·이름 변경·복제 등에서 saveRoom이 실패했을 때 토스트로 보여줄 문구를 만들 때 사용. (FR-SAV-06)

import type { SaveResult } from './repository';

type SaveFailureReason = Extract<SaveResult, { ok: false }>['reason'];

const SAVE_FAILURE_MESSAGES: Record<SaveFailureReason, string> = {
    quota: '저장 공간이 가득 차서 저장하지 못했어요. 안 쓰는 방을 삭제한 뒤 다시 시도해 주세요.',
    unavailable: '브라우저가 저장을 막고 있어서 저장하지 못했어요.',
    unknown: '저장하지 못했어요. 잠시 후 다시 시도해 주세요.',
};

export const getSaveFailureMessage = (reason: SaveFailureReason): string => SAVE_FAILURE_MESSAGES[reason];
