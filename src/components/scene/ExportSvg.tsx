// src/components/scene/ExportSvg.tsx
// 주요 기능: PNG 내보내기용 독립 SVG 그림 - 방 이름, 방 전체(구역·문·창문·가구 이름·방 크기 표시), 하단에 총 가격·점유율 (FR-SAV-05)
// 적용 개념: renderToStaticMarkup으로 문자열이 되는 순수 그림 컴포넌트, 스타일은 모두 인라인 SVG 속성(앱 CSS가 적용되지 않는 독립 이미지이므로), 시스템 글꼴
// 상호작용 연계: components/scene/exportRoomPng.tsx가 문자열로 만들어 PNG로 바꿈. 방 그림은 화면과 같은 RoomScene을 재사용해서 모양이 같음.
//               격자·선택 표시·가이드선은 그리지 않음. 크기 계산은 domain/exportLayout.ts. 사용자가 입력한 문자열(방 이름, 가구 이름)은 React가 이스케이프함. (NFR-07)

import type { RoomDocument } from '../../types/domain';
import { computeExportLayout } from '../../domain/exportLayout';
import { calcOccupancyPercent, calcTotalPrice } from '../../domain/pricing';
import { formatPercent, formatWon } from '../../util/format';
import RoomScene from './RoomScene';

// 독립 SVG 이미지에는 웹폰트가 없으므로 한글이 나오는 시스템 글꼴을 차례로 지정
const FONT_FAMILY = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif";

const ExportSvg: React.FC<{ doc: RoomDocument }> = ({ doc }) => {
    const layout = computeExportLayout(doc.room);
    const total = calcTotalPrice(doc.items);
    const occupancy = calcOccupancyPercent(doc.room, doc.items);

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={layout.canvasWidth}
            height={layout.canvasHeight}
            viewBox={`0 0 ${layout.canvasWidth} ${layout.canvasHeight}`}
            fontFamily={FONT_FAMILY}
        >
            <rect x={0} y={0} width={layout.canvasWidth} height={layout.canvasHeight} fill="#ffffff" />

            <text x={40} y={44} fontSize={30} fontWeight="bold" fill="#0f172a">
                {doc.name}
            </text>

            <g transform={`translate(${layout.roomX} ${layout.roomY}) scale(${layout.scale})`}>
                <RoomScene room={doc.room} items={doc.items} showLabels showDimensions labelSize={layout.labelSize} />
            </g>

            <text x={40} y={layout.footerY} fontSize={24} fill="#0f172a">
                {`총 가격 ${formatWon(total)}  ·  공간 점유율 ${formatPercent(occupancy)}`}
            </text>
        </svg>
    );
};

export default ExportSvg;
