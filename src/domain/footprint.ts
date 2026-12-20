// src/domain/footprint.ts
// 주요 기능: 배치된 가구의 점유 영역(회전을 반영한 직사각형) 계산, 90도 회전
// 적용 개념: 순수 함수, 좌표 계산
// 상호작용 연계: placement.ts(배치 판정), snap.ts, commands.ts(회전·이동)와 화면 렌더링에서 사용.
//
// [규칙 - 프로젝트_설계서.md 5.4절]
//   - PlacedItem의 width/depth는 회전 '전' 원본 크기, x/y는 회전을 반영한 점유 영역의 왼쪽 위
//   - rotation 0·180 -> 점유 크기 (width, depth) / 90·270 -> (depth, width)
//   - 회전은 시계 방향, 중심점을 유지하고, 결과 좌표는 정수로 반올림
//   - 방 안으로 가두는 일은 하지 않음 (commands.rotateItem이 처리)

import type { PlacedItem, Rect, Rotation, Size } from '../types/domain';

// Math.round(-0.4) 같은 값이 -0이 되어 비교가 어긋나는 것을 막으면서 정수로 바꿈
const toInt = (value: number): number => Math.round(value) || 0;

// 회전을 반영한 점유 영역의 가로·세로
export const getFootprintSize = (item: Pick<PlacedItem, 'width' | 'depth' | 'rotation'>): Size => {
    const isSideways = item.rotation === 90 || item.rotation === 270;
    return isSideways
        ? { width: item.depth, depth: item.width }
        : { width: item.width, depth: item.depth };
};

// 점유 영역: 왼쪽 위 (x, y)와 회전을 반영한 크기
export const getFootprint = (item: PlacedItem): Rect => ({
    x: item.x,
    y: item.y,
    ...getFootprintSize(item),
});

// 시계 방향으로 90도 회전한 새 가구를 돌려줌 (중심 유지)
// 예) 100×200 가구가 (50,50)에 있음 -> 점유 (50,50,100,200), 중심 (100,150)
//     90도 회전 -> 점유 크기 200×100, x = 100-100 = 0, y = 150-50 = 100 -> (0,100)
export const rotateItemClockwise = (item: PlacedItem): PlacedItem => {
    const before = getFootprint(item);
    const centerX = before.x + before.width / 2;
    const centerY = before.y + before.depth / 2;

    const rotation = ((item.rotation + 90) % 360) as Rotation;
    const after = getFootprintSize({ width: item.width, depth: item.depth, rotation });

    return {
        ...item,
        rotation,
        x: toInt(centerX - after.width / 2),
        y: toInt(centerY - after.depth / 2),
    };
};
