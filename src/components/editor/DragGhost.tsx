// src/components/editor/DragGhost.tsx
// 주요 기능: 가구를 끄는 동안 '놓일 자리'를 보여주는 고스트 - 놓을 수 있으면 반투명 가구색, 놓을 수 없으면 빨간색 + 점선 테두리
// 적용 개념: SVG 속성, 색만으로 상태를 전달하지 않기(무효는 빨강 + 점선 + 굵은 테두리) (프로젝트_설계서.md 10.3절)
// 상호작용 연계: RoomCanvas가 useItemDrag의 drag 상태로 그림. 드래그 중 다시 그려지는 요소는 이것과 가이드선·거리 표시뿐이라 가볍게 유지됨 (NFR-01).

import type { PlacedItem, Rect } from '../../types/domain';

interface DragGhostProps {
    item: PlacedItem;
    rect: Rect; // 놓일 위치 (점유 영역)
    valid: boolean;
}

const DragGhost: React.FC<DragGhostProps> = ({ item, rect, valid }) => (
    <rect
        x={rect.x}
        y={rect.y}
        width={rect.width}
        height={rect.depth}
        rx={2}
        pointerEvents="none"
        fill={valid ? item.color : '#ef4444'}
        fillOpacity={valid ? 0.6 : 0.35}
        stroke={valid ? '#0f172a' : '#dc2626'}
        strokeOpacity={valid ? 0.6 : 1}
        strokeWidth={valid ? 1.5 : 2.5}
        strokeDasharray={valid ? undefined : '6 4'}
        vectorEffect="non-scaling-stroke"
    />
);

export default DragGhost;
