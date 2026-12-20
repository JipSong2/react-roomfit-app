// src/domain/commands.ts
// 주요 기능: 가구·방 설정을 바꾸는 '명령' 모음 - 규칙 검사 후 성공하면 새 문서, 실패하면 이유 코드를 돌려줌
// 적용 개념: 순수 함수, 불변 갱신(원본을 수정하지 않고 새 객체 생성), 판별 유니온(ok: true | false)
// 상호작용 연계: 규칙 판정의 '단일 출처' (프로젝트_설계서.md 원칙 P-4)
//   - 화면/훅: dispatch 전에 같은 명령을 호출해 실패 이유(code)를 받아 안내 문구로 바꿔 보여줌 (messages.ts)
//   - editorReducer: 같은 명령을 다시 호출해 최종 검증하고, 성공했을 때만 기록(history)에 남김
//
// [공통 규칙]
//   - 명령은 입력 문서(doc)를 절대 수정하지 않음
//   - 바뀐 것이 없으면(예: 같은 위치로 이동) 성공으로 보고 '같은 문서'를 그대로 돌려줌 -> 기록에 쌓이지 않음
//   - ID와 현재 시각은 호출하는 쪽에서 만들어 넘김 (이 파일은 난수·시계를 쓰지 않음)

import type { EditorDoc, Obstacle, Opening, PlacedItem, RoomSpec } from '../types/domain';
import { MAX_ITEMS } from './constants';
import { getFootprint, rotateItemClockwise } from './footprint';
import { clampRectIntoRect } from './geometry';
import { checkItemPlacement, checkRoomResize, findLayoutViolations } from './placement';
import { findRoomSpecIssues, getRoomRect } from './room';

export type FailureCode =
    | 'not-found' // 대상을 찾을 수 없음
    | 'locked' // 잠긴 가구
    | 'out-of-room' // 방 밖
    | 'hits-blocked' // 배치 불가 구역·문 열림 영역
    | 'overlaps-item' // 다른 가구와 겹침
    | 'no-space' // 빈 자리가 없음 (빈 자리를 찾는 쪽에서 사용)
    | 'item-limit' // 가구 개수 한도
    | 'invalid-value' // 올바르지 않은 값
    | 'invalid-room' // 방 설정 값이 올바르지 않음 (구역·문·창문)
    | 'item-conflict' // 구역·문 변경이 이미 놓인 가구와 부딪힘
    | 'resize-conflict'; // 방 크기를 줄이면 항목이 잘리거나 겹침

export type CommandResult =
    | { ok: true; doc: EditorDoc }
    | { ok: false; code: FailureCode; count?: number }; // count: 문제가 된 항목 수 (안내 문구용)

const succeed = (doc: EditorDoc): CommandResult => ({ ok: true, doc });

const fail = (code: FailureCode, count?: number): CommandResult =>
    count === undefined ? { ok: false, code } : { ok: false, code, count };

// ─────────────────────────────────────────────
// 가구 명령
// ─────────────────────────────────────────────

// 새 위치·회전의 가구(next)가 규칙을 지키면 doc.items의 index 자리를 교체한 문서를 돌려줌
const placeItemAt = (doc: EditorDoc, index: number, next: PlacedItem): CommandResult => {
    const result = checkItemPlacement(next, { room: doc.room, items: doc.items });
    if (!result.ok) return fail(result.reason);

    return succeed({ ...doc, items: doc.items.map((item, i) => (i === index ? next : item)) });
};

// 가구 추가. 겹침 허용 가구(러그)는 맨 앞(= 가장 아래에 그려짐), 나머지는 맨 뒤(= 가장 위)에 들어감
export const addItem = (doc: EditorDoc, item: PlacedItem): CommandResult => {
    if (doc.items.length >= MAX_ITEMS) return fail('item-limit');
    if (doc.items.some(existing => existing.id === item.id)) return fail('invalid-value');
    if (!Number.isInteger(item.x) || !Number.isInteger(item.y)) return fail('invalid-value');

    const result = checkItemPlacement(item, { room: doc.room, items: doc.items });
    if (!result.ok) return fail(result.reason);

    return succeed({
        ...doc,
        items: item.allowOverlap ? [item, ...doc.items] : [...doc.items, item],
    });
};

// 가구 이동 (x, y = 회전을 반영한 점유 영역의 왼쪽 위, cm 정수)
export const moveItem = (doc: EditorDoc, id: string, x: number, y: number): CommandResult => {
    const index = doc.items.findIndex(item => item.id === id);
    if (index < 0) return fail('not-found');

    const item = doc.items[index];
    if (item.locked) return fail('locked');
    if (!Number.isInteger(x) || !Number.isInteger(y)) return fail('invalid-value');
    if (x === item.x && y === item.y) return succeed(doc); // 바뀐 것이 없음

    return placeItemAt(doc, index, { ...item, x, y });
};

// 시계 방향 90도 회전. 방 밖으로 나가면 방 안으로 밀어 넣어 보정하고, 그래도 규칙을 어기면 거부
export const rotateItem = (doc: EditorDoc, id: string): CommandResult => {
    const index = doc.items.findIndex(item => item.id === id);
    if (index < 0) return fail('not-found');

    const item = doc.items[index];
    if (item.locked) return fail('locked');

    const rotated = rotateItemClockwise(item);
    const adjusted = clampRectIntoRect(getFootprint(rotated), getRoomRect(doc.room));

    return placeItemAt(doc, index, { ...rotated, x: adjusted.x, y: adjusted.y });
};

export const deleteItem = (doc: EditorDoc, id: string): CommandResult => {
    const index = doc.items.findIndex(item => item.id === id);
    if (index < 0) return fail('not-found');
    if (doc.items[index].locked) return fail('locked');

    return succeed({ ...doc, items: doc.items.filter((_, i) => i !== index) });
};

export const toggleLock = (doc: EditorDoc, id: string): CommandResult => {
    const index = doc.items.findIndex(item => item.id === id);
    if (index < 0) return fail('not-found');

    return succeed({
        ...doc,
        items: doc.items.map((item, i) => (i === index ? { ...item, locked: !item.locked } : item)),
    });
};

export type ReorderTarget = 'front' | 'forward' | 'backward' | 'back';

// 겹치는 순서 조정. 배열의 뒤쪽일수록 위에 그려짐. front = 맨 위, back = 맨 아래
export const reorderItem = (doc: EditorDoc, id: string, to: ReorderTarget): CommandResult => {
    const index = doc.items.findIndex(item => item.id === id);
    if (index < 0) return fail('not-found');

    const last = doc.items.length - 1;
    const target = {
        front: last,
        forward: Math.min(index + 1, last),
        backward: Math.max(index - 1, 0),
        back: 0,
    }[to];

    if (target === index) return succeed(doc); // 이미 끝이라 바뀔 것이 없음

    const items = [...doc.items];
    const [moved] = items.splice(index, 1);
    items.splice(target, 0, moved);
    return succeed({ ...doc, items });
};

// ─────────────────────────────────────────────
// 방 설정 명령 (배치 불가 구역, 문·창문, 방 크기)
// ─────────────────────────────────────────────

// 바뀐 방(nextRoom)이 올바른지 확인: ① 바꾼 대상(targetId)에 문제가 없고 ② 이미 놓인 가구와 부딪히지 않음
const applyRoomChange = (doc: EditorDoc, nextRoom: RoomSpec, targetId: string): CommandResult => {
    const hasIssue = findRoomSpecIssues(nextRoom).some(issue => issue.ids.includes(targetId));
    if (hasIssue) return fail('invalid-room');

    const violations = findLayoutViolations(nextRoom, doc.items);
    if (violations.length > 0) return fail('item-conflict', violations.length);

    return succeed({ ...doc, room: nextRoom });
};

export const addObstacle = (doc: EditorDoc, obstacle: Obstacle): CommandResult => {
    if (doc.room.obstacles.some(existing => existing.id === obstacle.id)) return fail('invalid-value');

    const nextRoom = { ...doc.room, obstacles: [...doc.room.obstacles, obstacle] };
    return applyRoomChange(doc, nextRoom, obstacle.id);
};

// patch: 바꿀 값만 담아서 넘김 (id는 바꿀 수 없음)
export const updateObstacle = (
    doc: EditorDoc,
    id: string,
    patch: Partial<Omit<Obstacle, 'id'>>
): CommandResult => {
    if (!doc.room.obstacles.some(obstacle => obstacle.id === id)) return fail('not-found');

    const nextRoom = {
        ...doc.room,
        obstacles: doc.room.obstacles.map(obstacle =>
            obstacle.id === id ? { ...obstacle, ...patch, id } : obstacle
        ),
    };
    return applyRoomChange(doc, nextRoom, id);
};

export const deleteObstacle = (doc: EditorDoc, id: string): CommandResult => {
    if (!doc.room.obstacles.some(obstacle => obstacle.id === id)) return fail('not-found');

    return succeed({
        ...doc,
        room: { ...doc.room, obstacles: doc.room.obstacles.filter(obstacle => obstacle.id !== id) },
    });
};

export const addOpening = (doc: EditorDoc, opening: Opening): CommandResult => {
    if (doc.room.openings.some(existing => existing.id === opening.id)) return fail('invalid-value');

    const nextRoom = { ...doc.room, openings: [...doc.room.openings, opening] };
    return applyRoomChange(doc, nextRoom, opening.id);
};

export const updateOpening = (
    doc: EditorDoc,
    id: string,
    patch: Partial<Omit<Opening, 'id'>>
): CommandResult => {
    if (!doc.room.openings.some(opening => opening.id === id)) return fail('not-found');

    const nextRoom = {
        ...doc.room,
        openings: doc.room.openings.map(opening =>
            opening.id === id ? { ...opening, ...patch, id } : opening
        ),
    };
    return applyRoomChange(doc, nextRoom, id);
};

export const deleteOpening = (doc: EditorDoc, id: string): CommandResult => {
    if (!doc.room.openings.some(opening => opening.id === id)) return fail('not-found');

    return succeed({
        ...doc,
        room: { ...doc.room, openings: doc.room.openings.filter(opening => opening.id !== id) },
    });
};

// 방 크기 변경 (왼쪽 위 모서리 고정). 늘리는 변경은 항상 가능, 줄여서 항목이 잘리면 거부
export const resizeRoom = (doc: EditorDoc, width: number, depth: number): CommandResult => {
    if (width === doc.room.width && depth === doc.room.depth) return succeed(doc);

    const check = checkRoomResize(doc.room, doc.items, width, depth);
    if (check.ok) return succeed({ ...doc, room: { ...doc.room, width, depth } });

    return check.reason === 'invalid-size' ? fail('invalid-value') : fail('resize-conflict', check.violationCount);
};
