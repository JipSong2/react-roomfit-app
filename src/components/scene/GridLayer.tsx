// src/components/scene/GridLayer.tsx
// 주요 기능: 방 바닥의 격자선 - 격자 간격마다 옅은 선, 100cm(1m)마다 진한 선
// 적용 개념: React.memo, SVG path 하나로 많은 선 그리기(요소 수 줄이기), 화면 배율에 따른 표시 조절
// 상호작용 연계: RoomScene이 설정(settings.gridEnabled)이 켜져 있을 때 바닥 위에 그림. 너무 촘촘해서 지저분해지는 것을 막기 위해
//               화면에서 선 간격이 약 6px보다 좁아지면 해당 선은 숨김 (showMinor/showMajor는 호출하는 쪽이 배율로 계산함).

import { memo } from 'react';

export interface GridOptions {
    size: number; // 격자 간격 (cm)
    showMinor: boolean; // 격자 간격마다의 옅은 선
    showMajor: boolean; // 100cm마다의 진한 선
}

interface GridLayerProps extends GridOptions {
    width: number; // 방 가로 (cm)
    depth: number;
}

// 시작(step)부터 limit 앞까지 step 간격의 위치들 (skip(value)가 true인 위치는 제외)
const positions = (limit: number, step: number, skip: (value: number) => boolean = () => false): number[] => {
    const result: number[] = [];
    for (let value = step; value < limit; value += step) {
        if (!skip(value)) result.push(value);
    }
    return result;
};

// 세로선(x 위치들)과 가로선(y 위치들)을 path 문자열 하나로 만듦
const linesPath = (xs: number[], ys: number[], width: number, depth: number): string =>
    [...xs.map(x => `M${x} 0V${depth}`), ...ys.map(y => `M0 ${y}H${width}`)].join('');

const GridLayer: React.FC<GridLayerProps> = memo(({ width, depth, size, showMinor, showMajor }) => {
    const isMajor = (value: number) => value % 100 === 0;

    const minor = showMinor
        ? linesPath(positions(width, size, isMajor), positions(depth, size, isMajor), width, depth)
        : '';
    const major = showMajor ? linesPath(positions(width, 100), positions(depth, 100), width, depth) : '';

    return (
        <g pointerEvents="none">
            {minor && <path d={minor} stroke="#e2e8f0" strokeWidth={1} fill="none" vectorEffect="non-scaling-stroke" />}
            {major && <path d={major} stroke="#cbd5e1" strokeWidth={1} fill="none" vectorEffect="non-scaling-stroke" />}
        </g>
    );
});

GridLayer.displayName = 'GridLayer';

export default GridLayer;
