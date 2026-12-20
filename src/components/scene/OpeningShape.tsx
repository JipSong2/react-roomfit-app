// src/components/scene/OpeningShape.tsx
// 주요 기능: 벽의 문·창문을 그림 - 문은 열림 영역(옅은 색 사각형), 문짝, 열리는 호 / 창문은 벽 위의 이중선
// 적용 개념: SVG path(호), 두 번에 나눠 그리기(part), 좌표 계산은 openingGeometry.ts에 맡김
// 상호작용 연계: RoomScene이 같은 개구부에 대해 두 번 호출함
//   - part="area"  : 바닥 위에 깔리는 '문 열림 영역'(가구 아래에 그려짐)
//   - part="frame" : 방 윤곽선 위에 덮이는 벽의 틈, 문짝, 창문 (가구와 윤곽선 위에 그려짐)

import type { Opening, RoomSpec } from '../../types/domain';
import { getOpeningGeometry } from './openingGeometry';

interface OpeningShapeProps {
    room: Pick<RoomSpec, 'width' | 'depth'>;
    opening: Opening;
    part: 'area' | 'frame';
}

const OpeningShape: React.FC<OpeningShapeProps> = ({ room, opening, part }) => {
    const g = getOpeningGeometry(room, opening);
    const w = opening.width;

    if (part === 'area') {
        // 창문은 가구 배치에 영향이 없으므로 영역을 그리지 않음
        if (opening.kind !== 'door') return null;
        return (
            <rect
                pointerEvents="none"
                x={g.swingRect.x}
                y={g.swingRect.y}
                width={g.swingRect.width}
                height={g.swingRect.depth}
                fill="#e0f2fe"
                fillOpacity={0.7}
                stroke="#7dd3fc"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
            />
        );
    }

    // frame: 먼저 벽(윤곽선)을 바닥색으로 끊어서 '틈'을 만들고, 그 위에 문짝 또는 창문을 그림
    return (
        <g pointerEvents="none">
            <line
                x1={g.start.x}
                y1={g.start.y}
                x2={g.end.x}
                y2={g.end.y}
                stroke="#ffffff"
                strokeWidth={6}
                vectorEffect="non-scaling-stroke"
            />
            {opening.kind === 'door' ? (
                <>
                    {/* 열린 문짝 */}
                    <line
                        x1={g.hinge.x}
                        y1={g.hinge.y}
                        x2={g.leafEnd.x}
                        y2={g.leafEnd.y}
                        stroke="#334155"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                    />
                    {/* 문이 열리는 궤적(호) */}
                    <path
                        d={`M ${g.leafEnd.x} ${g.leafEnd.y} A ${w} ${w} 0 0 ${g.sweep} ${g.arcEnd.x} ${g.arcEnd.y}`}
                        fill="none"
                        stroke="#94a3b8"
                        strokeWidth={1.5}
                        strokeDasharray="4 3"
                        vectorEffect="non-scaling-stroke"
                    />
                </>
            ) : (
                <>
                    {/* 창문: 바깥 선 위에 옅은 선을 겹쳐서 유리처럼 보이게 */}
                    <line
                        x1={g.start.x}
                        y1={g.start.y}
                        x2={g.end.x}
                        y2={g.end.y}
                        stroke="#0ea5e9"
                        strokeWidth={5}
                        vectorEffect="non-scaling-stroke"
                    />
                    <line
                        x1={g.start.x}
                        y1={g.start.y}
                        x2={g.end.x}
                        y2={g.end.y}
                        stroke="#e0f2fe"
                        strokeWidth={2}
                        vectorEffect="non-scaling-stroke"
                    />
                </>
            )}
        </g>
    );
};

export default OpeningShape;
