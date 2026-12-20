// src/components/scene/RoomScene.tsx
// 주요 기능: 방 전체를 SVG로 그림 - 바닥, 배치 불가 구역, 문 열림 영역, 가구, 방 윤곽선, 문·창문
// 적용 개념: 정적(상호작용 없는) 렌더러, useId(무늬 id 충돌 방지), 그리는 순서(레이어), cm 좌표를 그대로 사용
// 상호작용 연계: 방 목록 카드·템플릿 카드 미리보기(RoomPreview)에서 쓰이고,
//               에디터 캔버스(4단계), 결과 화면(7단계), PNG 내보내기(8단계)도 같은 그림을 재사용함.
//               (렌더러를 바꾸고 싶을 때 이 폴더만 교체하면 됨 - 프로젝트_설계서.md 원칙 P-3)
//
// 이 컴포넌트는 <svg> 안에 들어가는 내용(<g>)만 그림. 좌표는 모두 cm이고, 확대·이동은 바깥 <svg>가 담당함.
// 그리는 순서(아래 -> 위): 바닥 -> 배치 불가 구역 -> 문 열림 영역 -> 가구(배열 순서, 뒤쪽이 위) -> 방 윤곽선 -> 문·창문
//
// 선택 사항: 격자(grid), 치수 표시(showDimensions), 가구 선택(selectedItemId + onSelectItem), 드래그(draggingItemId + onItemDragStart)는 에디터에서만 켬
// 방 설정 모드(6단계): dimItems로 가구를 흐리게(조작 불가) 하고, 구역을 선택·끌기(onSelectObstacle·onObstacleDragStart)할 수 있게 함 (선택 테두리는 RoomCanvas가 위에 그림)
// memo로 감싸서, 가구를 끄는 동안(고스트만 바뀜) 방 전체를 다시 그리지 않음 (NFR-01)

import { memo, useId } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Obstacle, PlacedItem, RoomSpec } from '../../types/domain';
import DimensionLabels from './DimensionLabels';
import GridLayer from './GridLayer';
import type { GridOptions } from './GridLayer';
import ItemShape from './ItemShape';
import ObstacleShape from './ObstacleShape';
import OpeningShape from './OpeningShape';

interface RoomSceneProps {
    room: RoomSpec;
    items: PlacedItem[];
    showLabels?: boolean; // 가구·구역 이름 표시 (기본 false: 작은 미리보기에는 글자가 불필요)
    labelSize?: number; // 글자 크기, cm 단위 (기본 14)
    grid?: GridOptions | null; // 격자 (기본 없음)
    showDimensions?: boolean; // 방 가로·세로 길이 표시 (기본 false)
    selectedItemId?: string | null; // 선택된 가구 (테두리는 바깥에서 따로 그림)
    onSelectItem?: (id: string) => void; // 넘기면 가구를 선택할 수 있게 됨 (에디터)
    draggingItemId?: string | null; // 지금 끌고 있는 가구 (흐리게 그림)
    onItemDragStart?: (event: ReactPointerEvent<SVGGElement>, item: PlacedItem) => void; // 가구를 눌러 드래그를 시작 (에디터)
    dimItems?: boolean; // 가구를 흐리게 하고 클릭을 받지 않게 함 (방 설정 모드)
    draggingObstacleId?: string | null; // 지금 끌고 있는 구역 (흐리게 그림)
    onSelectObstacle?: (id: string) => void; // 넘기면 구역을 선택할 수 있게 됨 (방 설정 모드)
    onObstacleDragStart?: (event: ReactPointerEvent<SVGGElement>, obstacle: Obstacle) => void;
}

const RoomScene: React.FC<RoomSceneProps> = ({
    room,
    items,
    showLabels = false,
    labelSize = 14,
    grid = null,
    showDimensions = false,
    selectedItemId = null,
    onSelectItem,
    draggingItemId = null,
    onItemDragStart,
    dimItems = false,
    draggingObstacleId = null,
    onSelectObstacle,
    onObstacleDragStart,
}) => {
    // 같은 화면에 방 그림이 여러 개 있어도 무늬 id가 겹치지 않게 함 (':' '«' 같은 문자는 url(#...)에서 문제가 될 수 있어 영문·숫자·_·- 외에는 제거. PNG 내보내기의 독립 SVG에서도 같은 코드를 씀)
    const patternId = `hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

    return (
        <g>
            <defs>
                <pattern id={patternId} width={14} height={14} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1={0} y1={0} x2={0} y2={14} stroke="#94a3b8" strokeWidth={4} />
                </pattern>
            </defs>

            {/* 바닥 */}
            <rect x={0} y={0} width={room.width} height={room.depth} fill="#ffffff" />

            {/* 격자 */}
            {grid && (
                <GridLayer
                    width={room.width}
                    depth={room.depth}
                    size={grid.size}
                    showMinor={grid.showMinor}
                    showMajor={grid.showMajor}
                />
            )}

            {/* 배치 불가 구역 */}
            {room.obstacles.map(obstacle => (
                <ObstacleShape
                    key={obstacle.id}
                    obstacle={obstacle}
                    patternId={patternId}
                    showLabel={showLabels}
                    labelSize={labelSize}
                    isGhosted={obstacle.id === draggingObstacleId}
                    onSelect={onSelectObstacle}
                    onDragStart={onObstacleDragStart}
                />
            ))}

            {/* 문 열림 영역 */}
            {room.openings.map(opening => (
                <OpeningShape key={opening.id} room={room} opening={opening} part="area" />
            ))}

            {/* 가구: 배열 순서대로, 뒤쪽이 위에 그려짐 (방 설정 모드에서는 흐리게, 클릭 불가) */}
            <g opacity={dimItems ? 0.4 : undefined} pointerEvents={dimItems ? 'none' : undefined}>
                {items.map(item => (
                    <ItemShape
                        key={item.id}
                        item={item}
                        showLabel={showLabels}
                        labelSize={labelSize}
                        isSelected={item.id === selectedItemId}
                        isGhosted={item.id === draggingItemId}
                        onSelect={onSelectItem}
                        onDragStart={onItemDragStart}
                    />
                ))}
            </g>

            {/* 방 윤곽선 */}
            <rect
                x={0}
                y={0}
                width={room.width}
                height={room.depth}
                fill="none"
                stroke="#475569"
                strokeWidth={3}
                vectorEffect="non-scaling-stroke"
            />

            {/* 문·창문 (윤곽선 위에 덮어서 벽에 틈을 냄) */}
            {room.openings.map(opening => (
                <OpeningShape key={opening.id} room={room} opening={opening} part="frame" />
            ))}

            {/* 방 크기 표시 */}
            {showDimensions && <DimensionLabels width={room.width} depth={room.depth} labelSize={labelSize} />}
        </g>
    );
};

export default memo(RoomScene);
