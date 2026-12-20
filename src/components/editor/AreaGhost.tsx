// src/components/editor/AreaGhost.tsx
// 주요 기능: 구역을 그리거나 끄는 동안의 미리보기 사각형 - 놓을 수 있으면 파랑, 없으면 빨강 + 점선, 크기("가로×세로 cm")를 함께 표시
// 적용 개념: SVG 속성, 색만으로 상태를 전달하지 않기(무효는 빨강 + 점선 + 굵은 테두리)
// 상호작용 연계: RoomCanvas가 useRoomDraw / useObstacleDrag의 미리보기 상태로 그림.

import type { Rect } from '../../types/domain';

interface AreaGhostProps {
    rect: Rect;
    valid: boolean;
    labelSize: number; // 글자 크기 (cm 단위)
}

const AreaGhost: React.FC<AreaGhostProps> = ({ rect, valid, labelSize }) => (
    <g pointerEvents="none">
        <rect
            x={rect.x}
            y={rect.y}
            width={rect.width}
            height={rect.depth}
            fill={valid ? '#38bdf8' : '#ef4444'}
            fillOpacity={valid ? 0.3 : 0.3}
            stroke={valid ? '#0284c7' : '#dc2626'}
            strokeWidth={valid ? 2 : 2.5}
            strokeDasharray={valid ? undefined : '6 4'}
            vectorEffect="non-scaling-stroke"
        />
        <text
            x={rect.x + rect.width / 2}
            y={rect.y + rect.depth / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={labelSize}
            fill="#0f172a"
            stroke="#ffffff"
            strokeWidth={labelSize * 0.3}
            paintOrder="stroke"
        >
            {rect.width}×{rect.depth} cm
        </text>
    </g>
);

export default AreaGhost;
