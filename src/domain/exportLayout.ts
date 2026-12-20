// src/domain/exportLayout.ts
// 주요 기능: PNG 내보내기 그림의 크기와 배치 계산 - 긴 변이 약 1500px가 되는 배율, 머리글(방 이름)·바닥글(총 가격·점유율) 자리, 글자 크기
// 적용 개념: 순수 함수, cm 좌표를 px로 바꾸는 배율 계산
// 상호작용 연계: components/scene/ExportSvg.tsx가 이 값으로 그림을 만들고, svgToPng가 같은 크기의 캔버스에 그림. (FR-SAV-05 AC2, 설계서 12.4)
//
// 배치(위 -> 아래): 머리글(방 이름 + 방 가로 길이 표시 자리) / 방 그림 / 바닥글. 좌우에는 세로 길이 표시가 들어갈 여백(PAD)이 있고,
// 방이 좁고 길어도 방 이름이 잘리지 않도록 그림의 최소 폭을 둠.

import type { RoomSpec } from '../types/domain';

const LONG_SIDE_PX = 1500; // 방의 긴 변을 이 크기(px)로 그림 (여백 포함하면 약 1600px)
const PAD_PX = 70; // 방 좌우 여백 (세로 길이 글자가 들어가는 자리)
const HEADER_PX = 90; // 방 이름 + 가로 길이 글자 자리
const FOOTER_PX = 80; // 총 가격·점유율 자리
const MIN_WIDTH_PX = 900; // 좁고 긴 방도 이 폭은 확보 (방 이름이 잘리지 않게)
const FONT_PX = 18; // 가구 이름·길이 표시의 글자 크기 (최종 이미지 기준 px)

export interface ExportLayout {
    scale: number; // 1cm가 몇 px인지
    canvasWidth: number;
    canvasHeight: number;
    roomX: number; // 방 왼쪽 위 모서리의 위치 (px)
    roomY: number;
    roomWidth: number; // 방 그림의 크기 (px)
    roomHeight: number;
    labelSize: number; // 글자 크기 (cm 단위, RoomScene에 넘김)
    footerY: number; // 바닥글 글자의 기준선 (px)
}

// 사용 예시: computeExportLayout({ width: 360, depth: 600 }) -> scale 2.5, 방 그림 900×1500px
export const computeExportLayout = (room: Pick<RoomSpec, 'width' | 'depth'>): ExportLayout => {
    const scale = LONG_SIDE_PX / Math.max(room.width, room.depth);
    const roomWidth = Math.round(room.width * scale);
    const roomHeight = Math.round(room.depth * scale);

    const canvasWidth = Math.max(roomWidth + PAD_PX * 2, MIN_WIDTH_PX);
    const canvasHeight = HEADER_PX + roomHeight + FOOTER_PX;

    return {
        scale,
        canvasWidth,
        canvasHeight,
        roomX: Math.round((canvasWidth - roomWidth) / 2),
        roomY: HEADER_PX,
        roomWidth,
        roomHeight,
        labelSize: FONT_PX / scale,
        footerY: HEADER_PX + roomHeight + 50,
    };
};
