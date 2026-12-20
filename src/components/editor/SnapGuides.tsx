// src/components/editor/SnapGuides.tsx
// 주요 기능: 드래그 중 가구가 벽·구역·다른 가구의 가장자리에 붙는 순간, 붙은 선을 눈에 띄게 보여줌 (FR-PLC-06 AC1)
// 적용 개념: SVG line, non-scaling-stroke(확대해도 선 굵기 고정), 색만으로 구분하지 않도록 점선 사용, 흰 바탕선으로 가독성 확보
// 상호작용 연계: RoomCanvas가 드래그 상태(drag.guideXs/guideYs)를 받아 방 위에 그림. 클릭을 가로채지 않도록 pointerEvents를 끔.
//
// [왜 이렇게 그리나] 벽에 붙을 때의 가이드선은 방 윤곽선(굵은 회색 선)과 같은 자리에 겹쳐서, 가는 점선만으로는 거의 안 보였음.
//   -> 흰 바탕선 위에 굵은 자주색 점선을 얹고, 방 바깥으로 살짝 길게(extend) 뻗어서 윤곽선 위에서도 눈에 띄게 함.

import type { RoomSpec } from '../../types/domain';

interface SnapGuidesProps {
    room: Pick<RoomSpec, 'width' | 'depth'>;
    guideXs: number[]; // 붙은 세로선의 x (cm)
    guideYs: number[]; // 붙은 가로선의 y (cm)
    extend?: number; // 방 바깥으로 더 뻗는 길이 (cm, 호출하는 쪽이 화면 배율에 맞춰 정함)
}

const haloProps = {
    stroke: '#ffffff',
    strokeWidth: 5,
    strokeOpacity: 0.9,
    vectorEffect: 'non-scaling-stroke' as const,
};

const lineProps = {
    stroke: '#c026d3',
    strokeWidth: 2.5,
    strokeDasharray: '8 5',
    vectorEffect: 'non-scaling-stroke' as const,
};

const SnapGuides: React.FC<SnapGuidesProps> = ({ room, guideXs, guideYs, extend = 0 }) => (
    <g pointerEvents="none">
        {guideXs.map(x => (
            <g key={`x${x}`}>
                <line x1={x} y1={-extend} x2={x} y2={room.depth + extend} {...haloProps} />
                <line x1={x} y1={-extend} x2={x} y2={room.depth + extend} {...lineProps} />
            </g>
        ))}
        {guideYs.map(y => (
            <g key={`y${y}`}>
                <line x1={-extend} y1={y} x2={room.width + extend} y2={y} {...haloProps} />
                <line x1={-extend} y1={y} x2={room.width + extend} y2={y} {...lineProps} />
            </g>
        ))}
    </g>
);

export default SnapGuides;
