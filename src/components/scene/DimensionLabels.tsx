// src/components/scene/DimensionLabels.tsx
// 주요 기능: 방의 가로·세로 길이를 방 바깥(위쪽, 왼쪽)에 글자로 표시 (예: "360 cm")
// 적용 개념: SVG text, 회전(rotate) 변환, CSS 변수 색(--canvas-ink: 다크 화면에서는 밝은 글자. PNG 내보내기에서는 변수가 없어 기본 회색이 쓰임)
// 상호작용 연계: RoomScene이 설정(settings.showDimensions)이 켜져 있을 때 그림. 방 바깥에 그려지므로
//               캔버스의 '화면 맞춤' 여백(FIT_PADDING_PX) 안에 들어오도록 글자 크기는 labelSize(cm)에 맞춤.

interface DimensionLabelsProps {
    width: number; // 방 가로 (cm)
    depth: number;
    labelSize: number; // 글자 크기 (cm 단위)
}

const DimensionLabels: React.FC<DimensionLabelsProps> = ({ width, depth, labelSize }) => {
    const fontSize = labelSize * 1.1;
    const gap = labelSize * 0.7; // 방 윤곽선과 글자 사이 간격

    return (
        <g fill="#475569" style={{ fill: 'var(--canvas-ink, #475569)' }} fontSize={fontSize} textAnchor="middle" pointerEvents="none">
            {/* 위쪽: 가로 길이 */}
            <text x={width / 2} y={-gap}>
                {width} cm
            </text>
            {/* 왼쪽: 세로 길이 (글자를 반시계 방향으로 눕힘) */}
            <text transform={`translate(${-gap} ${depth / 2}) rotate(-90)`}>{depth} cm</text>
        </g>
    );
};

export default DimensionLabels;
