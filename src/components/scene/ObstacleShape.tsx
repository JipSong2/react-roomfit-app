// src/components/scene/ObstacleShape.tsx
// 주요 기능: 배치 불가 구역 하나를 사선 무늬 상자로 그림 (이름이 있으면 가운데에 표시)
// 적용 개념: SVG pattern(반복 무늬), SVG 속성
// 상호작용 연계: RoomScene이 방 안의 구역마다 하나씩 그림. 무늬(pattern)는 RoomScene이 한 번만 정의하고 id를 넘겨줌.
//               (스타일을 SVG 속성으로 지정하는 이유는 ItemShape와 같음)
//               방 설정 모드(6단계)에서는 onSelect를 넘겨 선택할 수 있고(클릭·Enter·Tab), onDragStart로 끌어 옮길 수 있음. 끌고 있는 구역(isGhosted)은 흐리게.

import type { PointerEvent as ReactPointerEvent, SVGProps } from 'react';
import type { Obstacle } from '../../types/domain';

interface ObstacleShapeProps {
    obstacle: Obstacle;
    patternId: string; // RoomScene이 정의한 사선 무늬의 id
    showLabel: boolean;
    labelSize: number; // cm 단위
    isGhosted?: boolean; // 지금 끌고 있는 구역
    onSelect?: (id: string) => void; // 넘기면 선택 가능한 구역이 됨 (방 설정 모드)
    onDragStart?: (event: ReactPointerEvent<SVGGElement>, obstacle: Obstacle) => void;
}

const ObstacleShape: React.FC<ObstacleShapeProps> = ({ obstacle, patternId, showLabel, labelSize, isGhosted = false, onSelect, onDragStart }) => {
    const labelFits =
        obstacle.label.length > 0 &&
        obstacle.label.length * labelSize <= obstacle.width &&
        labelSize * 1.2 <= obstacle.depth;

    // 선택할 수 있을 때만 상호작용 속성을 붙임 (ItemShape와 같은 방식, 휠 버튼은 화면 이동에 양보)
    const interactiveProps: SVGProps<SVGGElement> = onSelect
        ? {
              role: 'button',
              tabIndex: 0,
              'aria-label': `배치 불가 구역${obstacle.label ? ` ${obstacle.label}` : ''}, 가로 ${obstacle.width}cm 세로 ${obstacle.depth}cm, 위치 ${obstacle.x}, ${obstacle.y}`,
              style: { cursor: 'grab', outline: 'none' },
              onPointerDown: event => {
                  if (event.button !== 0) return;
                  event.stopPropagation();
                  onSelect(obstacle.id);
                  onDragStart?.(event, obstacle);
              },
              onKeyDown: event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(obstacle.id);
                  }
              },
              onFocus: () => onSelect(obstacle.id),
          }
        : {};

    return (
        <g {...interactiveProps} opacity={isGhosted ? 0.35 : undefined}>
            <rect x={obstacle.x} y={obstacle.y} width={obstacle.width} height={obstacle.depth} fill="#e2e8f0" />
            <rect
                x={obstacle.x}
                y={obstacle.y}
                width={obstacle.width}
                height={obstacle.depth}
                fill={`url(#${patternId})`}
                stroke="#64748b"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
            />
            {showLabel && labelFits && (
                <text
                    x={obstacle.x + obstacle.width / 2}
                    y={obstacle.y + obstacle.depth / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={labelSize}
                    fill="#334155"
                    pointerEvents="none"
                >
                    {obstacle.label}
                </text>
            )}
        </g>
    );
};

export default ObstacleShape;
