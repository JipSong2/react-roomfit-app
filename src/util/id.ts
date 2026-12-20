// src/util/id.ts
// 주요 기능: 방, 가구, 구역 등의 고유 ID 생성
// 적용 개념: 유틸 함수
// 상호작용 연계: 가구 추가, 방 생성·복제, 사용자 지정 가구 등록 등 ID가 필요한 모든 곳에서 호출.
//
// crypto.randomUUID()는 보안 컨텍스트(https 또는 localhost)에서만 지원되므로,
// 그 외 환경(예: http://192.168.x.x 로 접속한 모바일 테스트)에서는 대체 방식으로 생성함.
// ※ domain/ 안의 순수 함수는 이 함수를 직접 부르지 않음 (ID는 호출하는 쪽에서 만들어 인자로 넘김)

export const createId = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};
