// src/components/scene/RoomPreview.tsx
// 주요 기능: 방 전체가 한눈에 보이는 작은 미리보기 그림 (자체 <svg> 포함)
// 적용 개념: SVG viewBox(cm 좌표를 화면 크기에 자동으로 맞춤), 접근성(role="img" + aria-label)
// 상호작용 연계: 방 목록 카드(RoomCard), 방 만들기의 템플릿 카드, 결과 화면의 큰 미리보기에서 사용.
//               크기는 부모가 className으로 정함 (예: 'h-40 w-full'). 방 비율은 항상 유지됨.

import type { PlacedItem, RoomSpec } from '../../types/domain';
import RoomScene from './RoomScene';

interface RoomPreviewProps {
    room: RoomSpec;
    items: PlacedItem[];
    ariaLabel: string; // 스크린 리더가 읽어줄 설명 (예: '내 원룸 미리보기')
    className?: string;
    showLabels?: boolean;
    labelSize?: number;
}

const RoomPreview: React.FC<RoomPreviewProps> = ({ room, items, ariaLabel, className, showLabels, labelSize }) => {
    // 윤곽선이 잘리지 않도록 방 크기의 3%만큼 여백
    const margin = Math.max(room.width, room.depth) * 0.03;

    return (
        <svg
            viewBox={`${-margin} ${-margin} ${room.width + margin * 2} ${room.depth + margin * 2}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={ariaLabel}
            className={className}
        >
            <RoomScene room={room} items={items} showLabels={showLabels} labelSize={labelSize} />
        </svg>
    );
};

export default RoomPreview;
