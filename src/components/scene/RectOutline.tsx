// src/components/scene/RectOutline.tsx
// 주요 기능: 사각형 영역(선택한 배치 불가 구역 등)을 강조하는 테두리 (주 색상의 실선 + 바깥 흰 선)
// 적용 개념: SVG 속성, 색만으로 구분하지 않기(굵은 이중 테두리)
// 상호작용 연계: RoomCanvas가 방 설정 모드에서 선택한 구역 위에 그림. 가구용 SelectionOutline과 같은 모양이며 클릭을 가로채지 않음.

import type { Rect } from '../../types/domain';

const RectOutline: React.FC<{ rect: Rect }> = ({ rect }) => (
    <g pointerEvents="none">
        <rect x={rect.x} y={rect.y} width={rect.width} height={rect.depth} fill="none" stroke="#ffffff" strokeWidth={6} vectorEffect="non-scaling-stroke" />
        <rect x={rect.x} y={rect.y} width={rect.width} height={rect.depth} fill="none" stroke="#0d9488" style={{ stroke: 'var(--color-brand-600)' }} strokeWidth={3} vectorEffect="non-scaling-stroke" />
    </g>
);

export default RectOutline;
