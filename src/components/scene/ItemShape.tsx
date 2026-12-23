// src/components/scene/ItemShape.tsx
// 주요 기능: 방에 놓인 가구 하나를 SVG로 그림 (색 상자, 앞면 표시, 이름). 에디터에서는 클릭·키보드로 선택할 수 있음
// 적용 개념: React.memo(props가 같으면 다시 그리지 않음), SVG 속성, 좌표는 cm 단위 그대로 사용, 접근성(role="button", aria-label, 키보드)
// 상호작용 연계: RoomScene이 items 배열 순서대로 그림. onSelect를 넘기면 선택 가능한 가구가 되고(에디터),
//               넘기지 않으면 그림만 그림(목록 카드·템플릿 미리보기). 선택 테두리는 SelectionOutline이 따로 그림.
//               가구를 눌렀을 때 onDragStart를 불러 드래그를 시작시킴(5단계). 잠금 가구는 점선 테두리 + 자물쇠 표시, 끌고 있는 가구(isGhosted)는 흐리게.
//
// 스타일은 Tailwind 클래스가 아니라 SVG 속성으로 지정함 -> PNG 내보내기(8단계)에서 같은 그림을 문자열로 만들어도 그대로 보이도록
// 앞면: 회전 0도일 때 아래쪽 변, 90도 왼쪽, 180도 위쪽, 270도 오른쪽

import { memo } from 'react';
import type { PointerEvent as ReactPointerEvent, SVGProps } from 'react';
import type { PlacedItem } from '../../types/domain';
import { getFootprint } from '../../domain/footprint';

interface ItemShapeProps {
    item: PlacedItem;
    showLabel: boolean;
    labelSize: number; // 글자 크기 (cm 단위. 화면 배율에 맞춰 호출하는 쪽이 정함)
    isSelected?: boolean;
    isGhosted?: boolean; // 지금 끌고 있는 가구(원래 자리는 흐리게 남기고 고스트가 따라다님)
    onSelect?: (id: string) => void; // 넘기면 선택 가능한 가구가 됨
    onDragStart?: (event: ReactPointerEvent<SVGGElement>, item: PlacedItem) => void; // 누르면 드래그 시작 (에디터)
}

// 잠금 표시: 점유 영역 오른쪽 위 모서리의 작은 자물쇠 (이모지 대신 도형 -> PNG 내보내기에서도 같게 보임)
const LockIcon: React.FC<{ x: number; y: number; size: number }> = ({ x, y, size }) => (
    <g pointerEvents="none">
        <rect x={x + size * 0.15} y={y + size * 0.45} width={size * 0.7} height={size * 0.5} rx={size * 0.08} fill="#0f172a" />
        <path
            d={`M ${x + size * 0.3} ${y + size * 0.45} V ${y + size * 0.3} a ${size * 0.2} ${size * 0.2} 0 0 1 ${size * 0.4} 0 V ${y + size * 0.45}`}
            fill="none"
            stroke="#0f172a"
            strokeWidth={size * 0.12}
        />
    </g>
);

// 앞면 표시선의 양 끝 좌표 (점유 영역 안쪽에 살짝 띄워서)
const getFrontMarker = (item: PlacedItem) => {
    const { x, y, width, depth } = getFootprint(item);
    const inset = Math.min(4, Math.min(width, depth) * 0.1);

    switch (item.rotation) {
        case 0:
            return { x1: x + width * 0.3, y1: y + depth - inset, x2: x + width * 0.7, y2: y + depth - inset };
        case 90:
            return { x1: x + inset, y1: y + depth * 0.3, x2: x + inset, y2: y + depth * 0.7 };
        case 180:
            return { x1: x + width * 0.3, y1: y + inset, x2: x + width * 0.7, y2: y + inset };
        case 270:
            return { x1: x + width - inset, y1: y + depth * 0.3, x2: x + width - inset, y2: y + depth * 0.7 };
    }
};

// 글자 너비 어림값 (글자 크기의 배수): 한글은 1, 영문·숫자·기호·공백은 0.6
const textUnits = (text: string): number =>
    Array.from(text).reduce((sum, char) => sum + (char.charCodeAt(0) < 128 ? 0.6 : 1), 0);

// 가구 이름을 몇 줄로 보여줄지 정함: 한 줄에 들어가면 1줄, 아니면 공백이나 '(' 앞에서 나눠 2줄, 그래도 안 들어가면 숨김(빈 배열)
const getLabelLines = (name: string, width: number, depth: number, labelSize: number): string[] => {
    const fits = (lines: string[]): boolean =>
        lines.every(line => textUnits(line) * labelSize <= width) && lines.length * labelSize * 1.2 <= depth;

    if (fits([name])) return [name];

    // 나눌 수 있는 위치가 여러 개면 긴 줄이 가장 짧아지는 것을 고름
    const longest = (lines: string[]): number => Math.max(...lines.map(textUnits));
    const [best] = Array.from(name.matchAll(/\s|\(/g), match => [name.slice(0, match.index).trim(), name.slice(match.index).trim()])
        .filter(lines => lines.every(line => line !== ''))
        .sort((a, b) => longest(a) - longest(b));

    return best && fits(best) ? best : [];
};

const ItemShape: React.FC<ItemShapeProps> = memo(({ item, showLabel, labelSize, isSelected = false, isGhosted = false, onSelect, onDragStart }) => {
    const footprint = getFootprint(item);
    const marker = getFrontMarker(item);

    // 이름은 상자 안에 들어갈 때만 보여줌 (길면 2줄)
    const labelLines = getLabelLines(item.name, footprint.width, footprint.depth, labelSize);

    // 잠금 표시가 들어갈 만큼 가구가 큰지
    const lockSize = labelSize * 1.4;
    const lockFits = item.locked && footprint.width >= lockSize * 2.2 && footprint.depth >= lockSize * 2.2;

    // 선택할 수 있는 가구일 때만 상호작용 속성을 붙임
    //  - 왼쪽 버튼으로 누르면 선택하고 드래그를 시작 / Enter·Space로 선택 / Tab으로 이동해 포커스를 받으면 선택(테두리로 어디에 있는지 보임)
    //  - 가구 위에서 누른 이벤트는 캔버스의 '빈 곳 드래그로 이동'과 섞이지 않도록 여기서 멈춤(stopPropagation)
    //    단, 휠 버튼(화면 이동)은 가구 위에서도 이동할 수 있게 캔버스로 넘김
    const interactiveProps: SVGProps<SVGGElement> = onSelect
        ? {
              role: 'button',
              tabIndex: 0,
              'aria-label': `${item.name}, 가로 ${footprint.width}cm 세로 ${footprint.depth}cm, 위치 ${item.x}, ${item.y}${item.locked ? ', 잠김' : ''}`,
              'aria-pressed': isSelected,
              style: { cursor: item.locked ? 'pointer' : 'grab', outline: 'none' },
              onPointerDown: event => {
                  if (event.button !== 0) return;
                  event.stopPropagation();
                  onSelect(item.id);
                  onDragStart?.(event, item);
              },
              onKeyDown: event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(item.id);
                  }
              },
              onFocus: () => onSelect(item.id),
          }
        : {};

    return (
        <g {...interactiveProps} opacity={isGhosted ? 0.35 : undefined}>
            <rect
                x={footprint.x}
                y={footprint.y}
                width={footprint.width}
                height={footprint.depth}
                rx={2}
                fill={item.color}
                fillOpacity={item.allowOverlap ? 0.55 : 0.9}
                stroke="#0f172a"
                strokeOpacity={0.45}
                strokeWidth={1.5}
                strokeDasharray={item.locked ? '6 4' : undefined}
                vectorEffect="non-scaling-stroke"
            />
            <line
                {...marker}
                stroke="#0f172a"
                strokeOpacity={0.7}
                strokeWidth={3}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
            />
            {lockFits && (
                <LockIcon
                    x={footprint.x + footprint.width - lockSize * 1.15}
                    y={footprint.y + lockSize * 0.15}
                    size={lockSize}
                />
            )}
            {showLabel && labelLines.length > 0 && (
                <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={labelSize}
                    fill="#0f172a"
                    pointerEvents="none"
                >
                    {labelLines.map((line, index) => (
                        <tspan
                            key={index}
                            x={footprint.x + footprint.width / 2}
                            y={footprint.y + footprint.depth / 2 + (index - (labelLines.length - 1) / 2) * labelSize * 1.2}
                        >
                            {line}
                        </tspan>
                    ))}
                </text>
            )}
        </g>
    );
});

ItemShape.displayName = 'ItemShape';

export default ItemShape;