// src/domain/furniture.ts
// 주요 기능: 카탈로그의 가구 종류(FurnitureType)로부터 방에 놓일 가구(PlacedItem)를 만들기
// 적용 개념: 순수 함수, 스냅샷 복사 (종류 정보를 복사해서 가져가므로 이후 카탈로그가 바뀌어도 영향받지 않음)
// 상호작용 연계: 카탈로그에서 가구를 추가할 때(4단계), 시작 템플릿의 가구를 만들 때(data/templates.ts), 복제할 때 사용.
//
// ※ ID는 호출하는 쪽에서 만들어 넘김 (이 파일은 난수·시계를 쓰지 않음)

import type { FurnitureType, PlacedItem, Rotation } from '../types/domain';

// x, y = 회전을 반영한 점유 영역의 왼쪽 위 (cm). 새 가구는 잠금이 풀린 상태
// 사용 예시: createItemFromType(sofa, createId(), 150, 120)
export const createItemFromType = (
    type: FurnitureType,
    id: string,
    x: number,
    y: number,
    rotation: Rotation = 0
): PlacedItem => ({
    id,
    typeId: type.id,
    name: type.name,
    width: type.width,
    depth: type.depth,
    price: type.price,
    color: type.color,
    allowOverlap: type.allowOverlap,
    x,
    y,
    rotation,
    locked: false,
});
