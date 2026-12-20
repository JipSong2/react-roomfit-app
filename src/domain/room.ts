// src/domain/room.ts
// 주요 기능: 방 자체에 대한 계산 - 방 영역, 벽 길이, 문 열림 영역, 막힌 영역, 사용 가능 면적, 방 설정 검증
// 적용 개념: 순수 함수, 좌표 계산
// 상호작용 연계: placement.ts(배치 판정), pricing.ts(점유율), commands.ts(구역·문·크기 변경), schema.ts(저장 데이터 검증)에서 사용.
//
// [용어 - 프로젝트_설계서.md 5~7장]
//   - 배치 불가 구역: 방 안의 직사각형 금지 구역 (기둥, 붙박이장 등)
//   - 문 열림 영역: 문 너비 × 문 너비의 정사각형으로 근사한, 문이 열리는 자리. 자동으로 가구를 놓을 수 없음
//   - 막힌 영역: 배치 불가 구역 + 문 열림 영역 (창문은 가구 배치에 영향을 주지 않으므로 포함하지 않음)
//   - 개구부 위치(offset): 벽의 '시작점'에서의 거리. top/bottom 벽은 왼쪽 끝, left/right 벽은 위쪽 끝 기준

import type { Opening, Rect, RoomSpec, WallSide } from '../types/domain';
import {
    DOOR_MAX,
    DOOR_MIN,
    OBSTACLE_LABEL_MAX,
    OBSTACLE_MIN,
    ROOM_MAX,
    ROOM_MIN,
    WINDOW_MAX,
    WINDOW_MIN,
} from './constants';
import { intersectRect, rectArea, rectContains, unionArea } from './geometry';

// 방 전체 영역: 왼쪽 위가 (0,0)
export const getRoomRect = (room: Pick<RoomSpec, 'width' | 'depth'>): Rect => ({
    x: 0,
    y: 0,
    width: room.width,
    depth: room.depth,
});

// 벽의 길이: 위·아래 벽은 방 가로, 왼쪽·오른쪽 벽은 방 세로
export const getWallLength = (room: Pick<RoomSpec, 'width' | 'depth'>, wall: WallSide): number =>
    wall === 'top' || wall === 'bottom' ? room.width : room.depth;

// 문 열림 영역 (문 너비 w인 정사각형, 벽에 붙어 방 안쪽으로 w만큼)
// 예) 방 400×300, 문 너비 90, offset 50
//     top (50,0,90,90) / bottom (50,210,90,90) / left (0,50,90,90) / right (310,50,90,90)
// ※ 문(door)에 쓰는 함수. 창문에는 쓰지 않음(getBlockedRects가 문만 골라서 호출)
export const getDoorSwingRect = (
    room: Pick<RoomSpec, 'width' | 'depth'>,
    door: Pick<Opening, 'wall' | 'offset' | 'width'>
): Rect => {
    const w = door.width;
    switch (door.wall) {
        case 'top':
            return { x: door.offset, y: 0, width: w, depth: w };
        case 'bottom':
            return { x: door.offset, y: room.depth - w, width: w, depth: w };
        case 'left':
            return { x: 0, y: door.offset, width: w, depth: w };
        case 'right':
            return { x: room.width - w, y: door.offset, width: w, depth: w };
    }
};

// 가구를 놓을 수 없는 영역들: 배치 불가 구역 + 문 열림 영역. 방 밖으로 나간 부분은 잘라냄
export const getBlockedRects = (room: RoomSpec): Rect[] => {
    const roomRect = getRoomRect(room);

    const rects: Rect[] = [
        ...room.obstacles.map(o => ({ x: o.x, y: o.y, width: o.width, depth: o.depth })),
        ...room.openings.filter(o => o.kind === 'door').map(door => getDoorSwingRect(room, door)),
    ];

    return rects
        .map(rect => intersectRect(roomRect, rect))
        .filter((rect): rect is Rect => rect !== null);
};

// 가구를 놓을 수 있는 전체 면적 = 방 면적 - 막힌 영역(겹치는 부분은 한 번만 뺌)
export const getUsableArea = (room: RoomSpec): number =>
    rectArea(getRoomRect(room)) - unionArea(getBlockedRects(room));

// ─────────────────────────────────────────────
// 방 설정 검증
// ─────────────────────────────────────────────

// 어떤 항목이 왜 문제인지: 화면에는 message를 보여주고, 방 크기 변경 검사는 ids로 '문제가 된 항목 수'를 셈
export interface RoomSpecIssue {
    target: 'room' | 'obstacle' | 'opening';
    ids: string[]; // 문제가 된 구역·개구부의 id (방 크기 문제는 빈 배열)
    message: string;
}

const isValidRoomSize = (value: number): boolean =>
    Number.isInteger(value) && value >= ROOM_MIN && value <= ROOM_MAX;

// 방 설정의 모든 문제점을 찾아서 돌려줌 (정상이면 빈 배열)
//   - 방 가로·세로 범위, 구역(정수·최소 크기·방 안 포함·이름 길이)
//   - 개구부(너비 범위, 위치, 벽 길이 안, 문 열림 영역이 방 안, 같은 벽의 다른 개구부와 겹침)
export const findRoomSpecIssues = (room: RoomSpec): RoomSpecIssue[] => {
    const issues: RoomSpecIssue[] = [];
    const roomRect = getRoomRect(room);

    if (!isValidRoomSize(room.width)) {
        issues.push({
            target: 'room',
            ids: [],
            message: `방 가로는 ${ROOM_MIN}~${ROOM_MAX}cm의 정수여야 해요.`,
        });
    }
    if (!isValidRoomSize(room.depth)) {
        issues.push({
            target: 'room',
            ids: [],
            message: `방 세로는 ${ROOM_MIN}~${ROOM_MAX}cm의 정수여야 해요.`,
        });
    }

    // ── 배치 불가 구역 ──
    room.obstacles.forEach((obstacle, index) => {
        const name = `배치 불가 구역 ${index + 1}번`;
        const add = (message: string) =>
            issues.push({ target: 'obstacle', ids: [obstacle.id], message });

        const rect: Rect = {
            x: obstacle.x,
            y: obstacle.y,
            width: obstacle.width,
            depth: obstacle.depth,
        };

        if (![rect.x, rect.y, rect.width, rect.depth].every(Number.isInteger)) {
            add(`${name}의 위치와 크기는 정수여야 해요.`);
        } else {
            if (rect.width < OBSTACLE_MIN || rect.depth < OBSTACLE_MIN) {
                add(`${name}의 가로·세로는 ${OBSTACLE_MIN}cm 이상이어야 해요.`);
            }
            if (!rectContains(roomRect, rect)) {
                add(`${name}이(가) 방 밖으로 나가요.`);
            }
        }

        if (obstacle.label.length > OBSTACLE_LABEL_MAX) {
            add(`${name}의 이름은 ${OBSTACLE_LABEL_MAX}자 이하여야 해요.`);
        }
    });

    // ── 문·창문 ──
    room.openings.forEach((opening, index) => {
        const kindName = opening.kind === 'door' ? '문' : '창문';
        const name = `개구부 ${index + 1}번(${kindName})`;
        const add = (message: string) =>
            issues.push({ target: 'opening', ids: [opening.id], message });

        const min = opening.kind === 'door' ? DOOR_MIN : WINDOW_MIN;
        const max = opening.kind === 'door' ? DOOR_MAX : WINDOW_MAX;
        const isWidthValid =
            Number.isInteger(opening.width) && opening.width >= min && opening.width <= max;
        const isOffsetValid = Number.isInteger(opening.offset) && opening.offset >= 0;

        if (!isWidthValid) add(`${name}의 너비는 ${min}~${max}cm의 정수여야 해요.`);
        if (!isOffsetValid) add(`${name}의 위치는 0 이상의 정수여야 해요.`);

        // 위치·너비가 올바를 때만 벽 길이와 문 열림 영역을 검사 (같은 원인으로 메시지가 겹치지 않게)
        if (isWidthValid && isOffsetValid) {
            const wallLength = getWallLength(room, opening.wall);
            if (opening.offset + opening.width > wallLength) {
                add(`${name}이(가) 벽 길이(${wallLength}cm)를 벗어나요.`);
            } else if (
                opening.kind === 'door' &&
                !rectContains(roomRect, getDoorSwingRect(room, opening))
            ) {
                add(`${name}이(가) 열리는 공간이 방 밖으로 나가요.`);
            }
        }
    });

    // 같은 벽의 개구부끼리 겹치는지 (끝이 맞닿는 것은 허용)
    for (let i = 0; i < room.openings.length; i++) {
        for (let j = i + 1; j < room.openings.length; j++) {
            const a = room.openings[i];
            const b = room.openings[j];
            if (a.wall !== b.wall) continue;
            if (a.width <= 0 || b.width <= 0) continue;

            if (a.offset < b.offset + b.width && b.offset < a.offset + a.width) {
                issues.push({
                    target: 'opening',
                    ids: [a.id, b.id],
                    message: `개구부 ${i + 1}번과 ${j + 1}번이 같은 벽에서 겹쳐요.`,
                });
            }
        }
    }

    return issues;
};

// 화면에 보여줄 문제 메시지 목록 (정상이면 빈 배열)
export const validateRoomSpec = (room: RoomSpec): string[] =>
    findRoomSpecIssues(room).map(issue => issue.message);
