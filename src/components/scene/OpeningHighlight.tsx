// src/components/scene/OpeningHighlight.tsx
// 주요 기능: 선택한 문·창문을 강조 - 문은 열림 영역 테두리, 창문은 벽 위의 굵은 선
// 적용 개념: SVG 속성, 좌표 계산은 openingGeometry.ts에 맡김
// 상호작용 연계: RoomCanvas가 방 설정 모드에서 패널 목록으로 선택한 개구부 위에 그림 (개구부는 캔버스에서 끌지 않고 패널로만 편집함)

import type { Opening, RoomSpec } from '../../types/domain';
import { getOpeningGeometry } from './openingGeometry';

interface OpeningHighlightProps {
    room: Pick<RoomSpec, 'width' | 'depth'>;
    opening: Opening;
}

const OpeningHighlight: React.FC<OpeningHighlightProps> = ({ room, opening }) => {
    const g = getOpeningGeometry(room, opening);

    return (
        <g pointerEvents="none">
            {opening.kind === 'door' && (
                <rect
                    x={g.swingRect.x}
                    y={g.swingRect.y}
                    width={g.swingRect.width}
                    height={g.swingRect.depth}
                    fill="none"
                    stroke="#0d9488"
                    style={{ stroke: 'var(--color-brand-600)' }}
                    strokeWidth={3}
                    vectorEffect="non-scaling-stroke"
                />
            )}
            <line
                x1={g.start.x}
                y1={g.start.y}
                x2={g.end.x}
                y2={g.end.y}
                stroke="#0d9488"
                style={{ stroke: 'var(--color-brand-600)' }}
                strokeWidth={7}
                strokeOpacity={0.6}
                vectorEffect="non-scaling-stroke"
            />
        </g>
    );
};

export default OpeningHighlight;
