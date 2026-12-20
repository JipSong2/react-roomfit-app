// src/domain/room.test.ts
// 방 계산(문 열림 영역, 막힌 영역, 사용 가능 면적)과 방 설정 검증이 의도대로 동작하는지 검사
import { describe, it, expect } from 'vitest';
import {
    getRoomRect,
    getWallLength,
    getDoorSwingRect,
    getBlockedRects,
    getUsableArea,
    findRoomSpecIssues,
    validateRoomSpec,
} from './room';
import { makeRoom, makeObstacle, makeOpening, rect } from './testFactories';

describe('getRoomRect / getWallLength', () => {
    it('방 영역은 왼쪽 위가 원점이다', () => {
        expect(getRoomRect(makeRoom())).toEqual(rect(0, 0, 400, 300));
    });

    it('위·아래 벽은 방 가로, 왼쪽·오른쪽 벽은 방 세로가 길이다', () => {
        const room = makeRoom();
        expect(getWallLength(room, 'top')).toBe(400);
        expect(getWallLength(room, 'bottom')).toBe(400);
        expect(getWallLength(room, 'left')).toBe(300);
        expect(getWallLength(room, 'right')).toBe(300);
    });
});

describe('getDoorSwingRect (방 400×300, 문 너비 90, 위치 50)', () => {
    const room = makeRoom();

    it('네 벽 모두 문 열림 영역이 벽에 붙어 방 안쪽으로 생긴다', () => {
        expect(getDoorSwingRect(room, { wall: 'top', offset: 50, width: 90 })).toEqual(rect(50, 0, 90, 90));
        expect(getDoorSwingRect(room, { wall: 'bottom', offset: 50, width: 90 })).toEqual(rect(50, 210, 90, 90));
        expect(getDoorSwingRect(room, { wall: 'left', offset: 50, width: 90 })).toEqual(rect(0, 50, 90, 90));
        expect(getDoorSwingRect(room, { wall: 'right', offset: 50, width: 90 })).toEqual(rect(310, 50, 90, 90));
    });
});

describe('getBlockedRects', () => {
    it('배치 불가 구역과 문 열림 영역을 모두 돌려준다', () => {
        const room = makeRoom({
            obstacles: [makeObstacle({ x: 0, y: 0, width: 40, depth: 40 })],
            openings: [makeOpening({ wall: 'bottom', offset: 50, width: 90 })],
        });
        expect(getBlockedRects(room)).toEqual([rect(0, 0, 40, 40), rect(50, 210, 90, 90)]);
    });

    it('창문은 막힌 영역에 포함하지 않는다', () => {
        const room = makeRoom({
            openings: [makeOpening({ kind: 'window', wall: 'top', offset: 100, width: 150 })],
        });
        expect(getBlockedRects(room)).toEqual([]);
    });

    it('방 밖으로 나간 부분은 잘라내고, 완전히 밖이면 버린다', () => {
        const room = makeRoom({
            obstacles: [
                makeObstacle({ id: 'a', x: 350, y: 250, width: 100, depth: 100 }),
                makeObstacle({ id: 'b', x: 500, y: 500, width: 10, depth: 10 }),
            ],
        });
        expect(getBlockedRects(room)).toEqual([rect(350, 250, 50, 50)]);
    });
});

describe('getUsableArea', () => {
    it('막힌 영역이 없으면 방 면적 그대로', () => {
        expect(getUsableArea(makeRoom())).toBe(120000);
    });

    it('100×100 구역 하나가 있으면 110000', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ x: 0, y: 0, width: 100, depth: 100 })] });
        expect(getUsableArea(room)).toBe(110000);
    });

    it('구역끼리 겹치면 합집합으로 계산한다: 120000 - 17500 = 102500', () => {
        const room = makeRoom({
            obstacles: [
                makeObstacle({ id: 'a', x: 0, y: 0, width: 100, depth: 100 }),
                makeObstacle({ id: 'b', x: 50, y: 50, width: 100, depth: 100 }),
            ],
        });
        expect(getUsableArea(room)).toBe(102500);
    });

    it('문 열림 영역과 구역이 겹치는 부분은 한 번만 뺀다', () => {
        // 문 (50,210,90,90) = 8100, 구역 (100,250,100,50) = 5000, 겹침 (100,250,40,50) = 2000
        const room = makeRoom({
            obstacles: [makeObstacle({ x: 100, y: 250, width: 100, depth: 50 })],
            openings: [makeOpening({ wall: 'bottom', offset: 50, width: 90 })],
        });
        expect(getUsableArea(room)).toBe(120000 - (8100 + 5000 - 2000));
    });

    it('창문은 사용 가능 면적에 영향을 주지 않는다', () => {
        const room = makeRoom({
            openings: [makeOpening({ kind: 'window', wall: 'top', offset: 100, width: 150 })],
        });
        expect(getUsableArea(room)).toBe(120000);
    });

    it('방 밖으로 나간 구역은 방 안쪽 부분만 뺀다', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ x: 350, y: 250, width: 100, depth: 100 })] });
        expect(getUsableArea(room)).toBe(120000 - 2500);
    });
});

describe('validateRoomSpec - 방 크기', () => {
    it('정상인 방은 문제가 없다', () => {
        expect(validateRoomSpec(makeRoom())).toEqual([]);
    });

    it('가로·세로 최소·최대 경계: 100, 2000은 통과, 99, 2001은 실패', () => {
        expect(validateRoomSpec(makeRoom({ width: 100, depth: 100 }))).toEqual([]);
        expect(validateRoomSpec(makeRoom({ width: 2000, depth: 2000 }))).toEqual([]);
        expect(validateRoomSpec(makeRoom({ width: 99 }))).toHaveLength(1);
        expect(validateRoomSpec(makeRoom({ width: 2001 }))).toHaveLength(1);
        expect(validateRoomSpec(makeRoom({ depth: 99 }))).toHaveLength(1);
        expect(validateRoomSpec(makeRoom({ depth: 2001 }))).toHaveLength(1);
    });

    it('정수가 아닌 크기는 실패', () => {
        expect(validateRoomSpec(makeRoom({ width: 100.5 }))).toHaveLength(1);
    });
});

describe('validateRoomSpec - 배치 불가 구역', () => {
    it('방 밖으로 나가는 구역은 실패하고, 문제가 된 구역 id를 알려준다', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ id: 'o1', x: 350, y: 250, width: 100, depth: 100 })] });
        const issues = findRoomSpecIssues(room);

        expect(issues).toHaveLength(1);
        expect(issues[0].target).toBe('obstacle');
        expect(issues[0].ids).toEqual(['o1']);
        expect(issues[0].message).toContain('방 밖');
    });

    it('방 경계에 딱 맞는 구역은 통과', () => {
        const room = makeRoom({ obstacles: [makeObstacle({ x: 300, y: 200, width: 100, depth: 100 })] });
        expect(validateRoomSpec(room)).toEqual([]);
    });

    it('가로·세로 최소 크기: 10cm는 통과, 9cm는 실패', () => {
        expect(validateRoomSpec(makeRoom({ obstacles: [makeObstacle({ width: 10, depth: 10 })] }))).toEqual([]);
        expect(validateRoomSpec(makeRoom({ obstacles: [makeObstacle({ width: 9, depth: 50 })] }))).toHaveLength(1);
        expect(validateRoomSpec(makeRoom({ obstacles: [makeObstacle({ width: 50, depth: 9 })] }))).toHaveLength(1);
    });

    it('정수가 아닌 위치·크기는 실패', () => {
        expect(validateRoomSpec(makeRoom({ obstacles: [makeObstacle({ x: 10.5 })] }))).toHaveLength(1);
    });

    it('이름은 20자까지: 20자는 통과, 21자는 실패', () => {
        expect(validateRoomSpec(makeRoom({ obstacles: [makeObstacle({ label: '가'.repeat(20) })] }))).toEqual([]);
        expect(validateRoomSpec(makeRoom({ obstacles: [makeObstacle({ label: '가'.repeat(21) })] }))).toHaveLength(1);
    });

    it('구역끼리 겹치는 것은 허용한다', () => {
        const room = makeRoom({
            obstacles: [
                makeObstacle({ id: 'a', x: 0, y: 0, width: 100, depth: 100 }),
                makeObstacle({ id: 'b', x: 50, y: 50, width: 100, depth: 100 }),
            ],
        });
        expect(validateRoomSpec(room)).toEqual([]);
    });
});

describe('validateRoomSpec - 문·창문', () => {
    it('문 너비 범위: 60, 150은 통과 / 59, 151은 실패', () => {
        const check = (width: number) => validateRoomSpec(makeRoom({ openings: [makeOpening({ width, offset: 50 })] }));
        expect(check(60)).toEqual([]);
        expect(check(150)).toEqual([]);
        expect(check(59)).toHaveLength(1);
        expect(check(151)).toHaveLength(1);
    });

    it('창문 너비 범위: 50, 400은 통과 / 49, 401은 실패', () => {
        const check = (width: number) =>
            validateRoomSpec(makeRoom({ openings: [makeOpening({ kind: 'window', wall: 'top', width, offset: 0 })] }));
        expect(check(50)).toEqual([]);
        expect(check(400)).toEqual([]);
        expect(check(49)).toHaveLength(1);
        expect(check(401)).toHaveLength(1);
    });

    it('벽 길이를 벗어나면 실패하고, 딱 맞으면 통과', () => {
        const check = (offset: number) =>
            validateRoomSpec(makeRoom({ openings: [makeOpening({ kind: 'window', wall: 'top', offset, width: 90 })] }));
        expect(check(310)).toEqual([]); // 310 + 90 = 400 (벽 끝에 딱 맞음)
        const over = check(350);
        expect(over).toHaveLength(1);
        expect(over[0]).toContain('벽 길이');
    });

    it('위치가 음수이거나 정수가 아니면 실패', () => {
        expect(validateRoomSpec(makeRoom({ openings: [makeOpening({ offset: -1 })] }))).toHaveLength(1);
        expect(validateRoomSpec(makeRoom({ openings: [makeOpening({ offset: 10.5 })] }))).toHaveLength(1);
    });

    it('같은 벽에서 겹치는 개구부는 실패하고, 두 개구부의 id를 모두 알려준다', () => {
        const room = makeRoom({
            openings: [
                makeOpening({ id: 'w1', kind: 'window', wall: 'top', offset: 100, width: 150 }),
                makeOpening({ id: 'w2', kind: 'window', wall: 'top', offset: 200, width: 100 }),
            ],
        });
        const issues = findRoomSpecIssues(room);

        expect(issues).toHaveLength(1);
        expect(issues[0].ids).toEqual(['w1', 'w2']);
    });

    it('끝이 맞닿는 개구부, 다른 벽의 개구부는 허용', () => {
        const touching = makeRoom({
            openings: [
                makeOpening({ id: 'w1', kind: 'window', wall: 'top', offset: 100, width: 150 }),
                makeOpening({ id: 'w2', kind: 'window', wall: 'top', offset: 250, width: 100 }),
            ],
        });
        const otherWalls = makeRoom({
            openings: [
                makeOpening({ id: 'w1', kind: 'window', wall: 'top', offset: 100, width: 150 }),
                makeOpening({ id: 'w2', kind: 'window', wall: 'bottom', offset: 100, width: 150 }),
            ],
        });
        expect(validateRoomSpec(touching)).toEqual([]);
        expect(validateRoomSpec(otherWalls)).toEqual([]);
    });

    it('문이 열리는 공간이 방 밖으로 나가면 실패한다', () => {
        // 방 깊이 100인데 위 벽 문 너비 150 -> 열림 영역 150×150이 방 아래로 삐져나감
        const room = makeRoom({
            width: 400,
            depth: 100,
            openings: [makeOpening({ wall: 'top', offset: 50, width: 150 })],
        });
        const messages = validateRoomSpec(room);

        expect(messages).toHaveLength(1);
        expect(messages[0]).toContain('열리는 공간');
    });

    it('창문은 열림 영역 검사를 하지 않는다', () => {
        const room = makeRoom({
            width: 400,
            depth: 100,
            openings: [makeOpening({ kind: 'window', wall: 'top', offset: 50, width: 150 })],
        });
        expect(validateRoomSpec(room)).toEqual([]);
    });
});
