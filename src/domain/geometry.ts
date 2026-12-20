// src/domain/geometry.ts
// 주요 기능: 직사각형(Rect) 기본 계산 - 겹침 판정, 포함 판정, 교집합, 합집합 면적, 범위 안으로 가두기
// 적용 개념: 순수 함수, TypeScript 타입
// 상호작용 연계: placement.ts(배치 판정), room.ts(방 검증·사용 면적), snap.ts, pricing.ts(점유율)에서 사용.
//
// [판정 규칙 - 프로젝트_설계서.md 5.5절]
//   - 겹침: 겹치는 '면적'이 0보다 클 때만 겹침. 변이 맞닿는 것은 겹침이 아님 (모두 엄격한 부등호)
//   - 포함: 경계에 닿는 것은 허용 (안쪽 사각형이 바깥 사각형의 변에 붙어 있어도 포함)
//   - 가로·세로가 0 이하인 사각형은 '면적이 없는 사각형'으로 보고 어떤 것과도 겹치지 않는 것으로 취급
// ※ 이 파일의 함수는 입력을 수정하지 않고, 새 객체를 만들어 돌려줌

import type { Rect } from '../types/domain';

// 면적이 있는 사각형인지 (가로·세로가 모두 0보다 큼)
const hasArea = (r: Rect): boolean => r.width > 0 && r.depth > 0;

// 사용 예시: rectsOverlap({x:0,y:0,width:10,depth:10}, {x:10,y:0,width:10,depth:10}) -> false (변만 맞닿음)
export const rectsOverlap = (a: Rect, b: Rect): boolean => {
    if (!hasArea(a) || !hasArea(b)) return false;
    return (
        a.x < b.x + b.width &&
        b.x < a.x + a.width &&
        a.y < b.y + b.depth &&
        b.y < a.y + a.depth
    );
};

// outer 안에 inner가 완전히 들어 있는지 (경계 접촉 허용)
export const rectContains = (outer: Rect, inner: Rect): boolean =>
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.depth <= outer.y + outer.depth;

export const rectArea = (r: Rect): number => r.width * r.depth;

// 두 사각형이 겹치는 부분. 겹치는 면적이 없으면(떨어져 있거나 변만 맞닿으면) null
export const intersectRect = (a: Rect, b: Rect): Rect | null => {
    const left = Math.max(a.x, b.x);
    const top = Math.max(a.y, b.y);
    const right = Math.min(a.x + a.width, b.x + b.width);
    const bottom = Math.min(a.y + a.depth, b.y + b.depth);

    if (right <= left || bottom <= top) return null;
    return { x: left, y: top, width: right - left, depth: bottom - top };
};

// 여러 사각형이 차지하는 전체 면적 (겹치는 부분은 한 번만 계산)
// 방법: 좌표 압축 - 모든 x 경계로 세로 띠를 나누고, 각 띠를 덮는 사각형들의 y 구간을 합쳐서 길이를 구함
//   예) (0,0,10,10)과 (5,5,10,10) -> 100 + 100 - 25(겹침) = 175
export const unionArea = (rects: Rect[]): number => {
    const valid = rects.filter(hasArea);
    if (valid.length === 0) return 0;

    // 모든 사각형의 왼쪽·오른쪽 x 좌표 (중복 제거, 오름차순)
    const xs = Array.from(new Set(valid.flatMap(r => [r.x, r.x + r.width]))).sort((a, b) => a - b);

    let total = 0;
    for (let i = 0; i < xs.length - 1; i++) {
        const left = xs[i];
        const right = xs[i + 1];

        // 이 세로 띠(left~right)를 완전히 덮는 사각형들의 y 구간
        const intervals = valid
            .filter(r => r.x <= left && r.x + r.width >= right)
            .map(r => [r.y, r.y + r.depth] as const)
            .sort((a, b) => a[0] - b[0]);

        // 겹치는 y 구간을 합쳐서 실제로 덮인 길이 계산
        let covered = 0;
        let currentEnd = -Infinity;
        for (const [start, end] of intervals) {
            if (start > currentEnd) {
                covered += end - start;
                currentEnd = end;
            } else if (end > currentEnd) {
                covered += end - currentEnd;
                currentEnd = end;
            }
        }

        total += (right - left) * covered;
    }

    return total;
};

// rect의 크기는 그대로 두고, 위치만 bounds 안으로 옮김
// bounds보다 rect가 크면 bounds의 왼쪽 위에 맞춤
export const clampRectIntoRect = (rect: Rect, bounds: Rect): Rect => {
    const x = Math.max(bounds.x, Math.min(rect.x, bounds.x + bounds.width - rect.width));
    const y = Math.max(bounds.y, Math.min(rect.y, bounds.y + bounds.depth - rect.depth));
    return { ...rect, x, y };
};
