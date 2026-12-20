// src/components/scene/SelectionOutline.tsx
// 주요 기능: 선택한 가구를 강조하는 테두리 (주 색상의 실선 + 안쪽 흰 선)
// 적용 개념: SVG 속성, 색만으로 구분하지 않기(굵은 이중 테두리)
// 상호작용 연계: RoomCanvas가 선택된 가구 위에 그림. 클릭을 가로채지 않도록 pointerEvents를 꺼 둠.
//               가구의 점유 영역(getFootprint) 기준이라 회전한 가구도 맞게 표시됨.

import type { PlacedItem } from '../../types/domain';
import { getFootprint } from '../../domain/footprint';

interface SelectionOutlineProps {
    item: PlacedItem;
}

const SelectionOutline: React.FC<SelectionOutlineProps> = ({ item }) => {
    const { x, y, width, depth } = getFootprint(item);

    return (
        <g pointerEvents="none">
            {/* 바깥 흰 테두리 + 안쪽 색 테두리: 배경색과 상관없이 잘 보이게 */}
            <rect x={x} y={y} width={width} height={depth} fill="none" stroke="#ffffff" strokeWidth={6} vectorEffect="non-scaling-stroke" />
            <rect x={x} y={y} width={width} height={depth} fill="none" stroke="#0d9488" style={{ stroke: 'var(--color-brand-600)' }} strokeWidth={3} vectorEffect="non-scaling-stroke" />
        </g>
    );
};

export default SelectionOutline;
