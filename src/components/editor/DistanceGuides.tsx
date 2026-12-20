// src/components/editor/DistanceGuides.tsx
// 주요 기능: 선택한(또는 끌고 있는) 가구에서 위·아래·왼쪽·오른쪽 방 벽까지의 거리를 보조선과 "NN cm"로 표시 (FR-PLC-14)
// 적용 개념: 순수 함수(domain/measure.getWallDistances)로 계산하고 이 컴포넌트는 그리기만 함, SVG text(글자 테두리로 가독성 확보)
// 상호작용 연계: RoomCanvas가 선택한 가구의 점유 영역(드래그 중에는 고스트의 영역)을 넘겨 그림. 표시 대상은 방 벽뿐임.
//               벽에 붙어 거리가 0이면 선 대신 가구 안쪽 가장자리에 "0 cm"를 표시함.

import type { Rect, RoomSpec } from '../../types/domain';
import { getWallDistances } from '../../domain/measure';

interface DistanceGuidesProps {
    room: Pick<RoomSpec, 'width' | 'depth'>;
    rect: Rect; // 가구의 점유 영역
    labelSize: number; // 글자 크기 (cm 단위, 화면 배율에 맞춰 호출하는 쪽이 정함)
}

interface Guide {
    key: string;
    distance: number;
    line: { x1: number; y1: number; x2: number; y2: number }; // 벽에서 가구 변까지
    label: { x: number; y: number; anchor: 'start' | 'middle' | 'end' };
}

const DistanceGuides: React.FC<DistanceGuidesProps> = ({ room, rect, labelSize }) => {
    const d = getWallDistances(room, rect);
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.depth / 2;
    const right = rect.x + rect.width;
    const bottom = rect.y + rect.depth;
    const pad = labelSize * 0.4;

    // 거리가 있으면 보조선의 옆, 0이면 가구 안쪽 가장자리에 라벨을 둠
    const guides: Guide[] = [
        {
            key: 'top',
            distance: d.top,
            line: { x1: cx, y1: 0, x2: cx, y2: rect.y },
            label:
                d.top > 0
                    ? { x: cx + pad, y: rect.y / 2, anchor: 'start' }
                    : { x: cx, y: rect.y + labelSize * 1.1, anchor: 'middle' },
        },
        {
            key: 'bottom',
            distance: d.bottom,
            line: { x1: cx, y1: bottom, x2: cx, y2: room.depth },
            label:
                d.bottom > 0
                    ? { x: cx + pad, y: (bottom + room.depth) / 2, anchor: 'start' }
                    : { x: cx, y: bottom - labelSize * 0.5, anchor: 'middle' },
        },
        {
            key: 'left',
            distance: d.left,
            line: { x1: 0, y1: cy, x2: rect.x, y2: cy },
            label:
                d.left > 0
                    ? { x: rect.x / 2, y: cy - pad, anchor: 'middle' }
                    : { x: rect.x + pad, y: cy, anchor: 'start' },
        },
        {
            key: 'right',
            distance: d.right,
            line: { x1: right, y1: cy, x2: room.width, y2: cy },
            label:
                d.right > 0
                    ? { x: (right + room.width) / 2, y: cy - pad, anchor: 'middle' }
                    : { x: right - pad, y: cy, anchor: 'end' },
        },
    ];

    return (
        <g pointerEvents="none">
            {guides.map(guide => (
                <g key={guide.key}>
                    {guide.distance > 0 && (
                        <line
                            {...guide.line}
                            stroke="#0d9488"
                            style={{ stroke: 'var(--color-brand-600)' }}
                            strokeWidth={1.5}
                            strokeDasharray="4 3"
                            vectorEffect="non-scaling-stroke"
                        />
                    )}
                    <text
                        x={guide.label.x}
                        y={guide.label.y}
                        textAnchor={guide.label.anchor}
                        dominantBaseline="central"
                        fontSize={labelSize * 0.95}
                        fill="#0f766e"
                        style={{ fill: 'var(--color-brand-700)' }}
                        stroke="#ffffff"
                        strokeWidth={labelSize * 0.3}
                        paintOrder="stroke"
                        strokeLinejoin="round"
                    >
                        {guide.distance} cm
                    </text>
                </g>
            ))}
        </g>
    );
};

export default DistanceGuides;
