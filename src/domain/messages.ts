// src/domain/messages.ts
// 주요 기능: 실패 이유 코드(FailureCode)를 사용자에게 보여줄 한국어 문구로 바꾸기
// 적용 개념: Record 타입(모든 코드에 문구가 있는지 컴파일러가 확인), 문구를 한 곳에 모으기
// 상호작용 연계: 드래그·회전·숫자 입력·추가 등에서 규칙 위반이 났을 때 토스트로 보여줄 문구를 만들 때 사용.
//               schema.ts도 저장 데이터의 배치 위반 사유를 설명할 때 사용.
//               (PlacementReason 'out-of-room' | 'hits-blocked' | 'overlaps-item'도 FailureCode의 일부라 그대로 사용 가능)

import { MAX_ITEMS } from './constants';
import type { FailureCode } from './commands';

export const FAILURE_MESSAGES: Record<FailureCode, string> = {
    'out-of-room': '방 밖으로는 놓을 수 없어요',
    'hits-blocked': '배치 불가 구역이나 문이 열리는 자리라 놓을 수 없어요',
    'overlaps-item': '다른 가구와 겹쳐서 놓을 수 없어요',
    'no-space': '배치할 빈 공간이 없어요',
    'item-limit': `한 방에는 가구를 ${MAX_ITEMS}개까지 놓을 수 있어요`,
    locked: '잠긴 가구예요. 잠금을 풀어 주세요',
    'invalid-value': '올바른 숫자를 입력해 주세요',
    'invalid-room': '방 설정 값이 올바르지 않아요',
    'item-conflict': '이미 놓인 가구와 겹쳐서 적용할 수 없어요',
    'resize-conflict': '이 크기로는 줄일 수 없어요. 방 밖으로 나가거나 겹치는 항목이 있어요',
    'not-found': '대상을 찾을 수 없어요',
};

// count가 있으면(문제가 된 항목 수) 더 구체적인 문구로 바꿔 줌
//   예) getFailureMessage('resize-conflict', 3) -> '이 크기로 줄이면 3개 항목이 방 밖으로 나가거나 겹쳐요'
export const getFailureMessage = (code: FailureCode, count?: number): string => {
    if (count !== undefined && count > 0) {
        if (code === 'resize-conflict') {
            return `이 크기로 줄이면 ${count}개 항목이 방 밖으로 나가거나 겹쳐요`;
        }
        if (code === 'item-conflict') {
            return `이미 놓인 가구 ${count}개와 겹쳐서 적용할 수 없어요`;
        }
    }
    return FAILURE_MESSAGES[code];
};
