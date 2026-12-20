// src/components/scene/openingGeometry.ts
// 주요 기능: 문·창문을 그리기 위한 좌표 계산 (벽 위의 시작·끝점, 문의 경첩·열린 문짝 끝·호의 끝, 호의 방향)
// 적용 개념: 순수 함수, 벡터 계산, SVG 호(arc) 방향(sweep) 결정
// 상호작용 연계: OpeningShape.tsx가 이 계산 결과로 SVG를 그림. React에 의존하지 않아서 테스트할 수 있음.
//
// [계산 방식]
//   벽마다 '벽을 따라가는 방향 a'와 '방 안쪽 방향 n'이 정해져 있음
//     top    : 시작 (offset, 0)          a = (1, 0)   n = ( 0,  1)
//     bottom : 시작 (offset, depth)      a = (1, 0)   n = ( 0, -1)
//     left   : 시작 (0, offset)          a = (0, 1)   n = ( 1,  0)
//     right  : 시작 (width, offset)      a = (0, 1)   n = (-1,  0)
//   경첩(hinge)이 'start'면 개구부의 시작점이 경첩, 'end'면 끝점이 경첩 (그림용)
//   열린 문짝은 경첩에서 방 안쪽(n)으로 너비만큼, 호는 열린 문짝 끝에서 닫힌 문 끝까지 그림
//   SVG 호의 방향(sweep): n에서 u(닫힌 문 쪽 방향)로 도는 방향이 시계 방향이면 1, 아니면 0 (외적의 부호)

import type { Opening, Point, Rect, RoomSpec } from '../../types/domain';

export interface OpeningGeometry {
    start: Point; // 벽 위 개구부의 시작점
    end: Point; // 벽 위 개구부의 끝점
    hinge: Point; // 문 경첩 위치
    leafEnd: Point; // 문을 90도 열었을 때 문짝 끝
    arcEnd: Point; // 문을 닫았을 때 문짝 끝 (호의 끝)
    sweep: 0 | 1; // SVG 호 방향 (1 = 시계 방향)
    swingRect: Rect; // 문이 열리는 영역(너비×너비 정사각형)
}

type WallVectors = { start: Point; along: Point; inward: Point };

const getWallVectors = (room: Pick<RoomSpec, 'width' | 'depth'>, opening: Opening): WallVectors => {
    switch (opening.wall) {
        case 'top':
            return { start: { x: opening.offset, y: 0 }, along: { x: 1, y: 0 }, inward: { x: 0, y: 1 } };
        case 'bottom':
            return { start: { x: opening.offset, y: room.depth }, along: { x: 1, y: 0 }, inward: { x: 0, y: -1 } };
        case 'left':
            return { start: { x: 0, y: opening.offset }, along: { x: 0, y: 1 }, inward: { x: 1, y: 0 } };
        case 'right':
            return { start: { x: room.width, y: opening.offset }, along: { x: 0, y: 1 }, inward: { x: -1, y: 0 } };
    }
};

const move = (from: Point, direction: Point, distance: number): Point => ({
    x: from.x + direction.x * distance,
    y: from.y + direction.y * distance,
});

// 사용 예시: 방 400×300, 아래 벽 문(위치 50, 너비 90, 경첩 start)
//   -> hinge (50,300), leafEnd (50,210), arcEnd (140,300), sweep 1
export const getOpeningGeometry = (room: Pick<RoomSpec, 'width' | 'depth'>, opening: Opening): OpeningGeometry => {
    const { start: wallStart, along, inward } = getWallVectors(room, opening);
    const w = opening.width;

    const end = move(wallStart, along, w);
    const hingeAtStart = opening.hinge === 'start';
    const hinge = hingeAtStart ? wallStart : end;
    const toClosedEnd: Point = hingeAtStart ? along : { x: -along.x, y: -along.y }; // 경첩에서 닫힌 문 끝 쪽으로 향하는 방향

    const cross = inward.x * toClosedEnd.y - inward.y * toClosedEnd.x;

    // 문 열림 영역: 벽에 붙어 방 안쪽으로 너비만큼 (room.ts의 getDoorSwingRect와 같은 규칙)
    const xs = [wallStart.x, end.x, move(wallStart, inward, w).x, move(end, inward, w).x];
    const ys = [wallStart.y, end.y, move(wallStart, inward, w).y, move(end, inward, w).y];
    const swingRect: Rect = {
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        depth: Math.max(...ys) - Math.min(...ys),
    };

    return {
        start: wallStart,
        end,
        hinge,
        leafEnd: move(hinge, inward, w),
        arcEnd: move(hinge, toClosedEnd, w),
        sweep: cross > 0 ? 1 : 0,
        swingRect,
    };
};
