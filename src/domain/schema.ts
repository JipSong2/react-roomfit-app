// src/domain/schema.ts
// 주요 기능: 저장소(localStorage)나 JSON 파일에서 읽은 데이터를 검증해서 안전한 타입으로 바꾸기
//           (방 문서 / 사용자 라이브러리 / 설정) + 빈 문서 만들기, 목록용 요약 만들기
// 적용 개념: unknown 타입 좁히기(type guard), 입력 검증, 기본값 채우기, 판별 유니온(ok: true | false)
// 상호작용 연계: storage/ 의 Repository가 읽은 데이터를 이 파일의 parse 함수로 거른 뒤에만 사용하고,
//               JSON 불러오기도 parseRoomDocument를 통과해야 방으로 추가됨 (프로젝트_설계서.md 원칙 P-8).
//
// [검증 수준]
//   - parseRoomDocument : 엄격함. 하나라도 틀리면 실패하고 사용자가 이해할 수 있는 이유 목록을 돌려줌
//   - parseLibrary / parseSettings : 관대함. 잘못된 항목은 버리거나 기본값으로 채워서 앱이 계속 동작하게 함
//   - 알 수 없는 추가 필드는 버리고, 알고 있는 필드만 담은 새 객체를 만들어 돌려줌

import type {
    FurnitureCategory,
    FurnitureType,
    Library,
    Obstacle,
    ObstacleKind,
    Opening,
    PlacedItem,
    RoomDocument,
    RoomSpec,
    RoomSummary,
    Rotation,
    Settings,
    SurfaceId,
    ThemeId,
} from '../types/domain';
import {
    BUDGET_MAX,
    FURNITURE_MAX,
    FURNITURE_MIN,
    FURNITURE_NAME_MAX,
    GRID_DEFAULT,
    GRID_SIZES,
    MAX_CUSTOM_TYPES,
    MAX_ITEMS,
    PRICE_MAX,
    ROOM_NAME_MAX,
    SURFACE_DEFAULT,
    SURFACE_IDS,
    THEME_DEFAULT,
    THEME_IDS,
} from './constants';
import { getFailureMessage } from './messages';
import { findLayoutViolations } from './placement';
import { calcTotalPrice } from './pricing';
import { validateRoomSpec } from './room';

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

// ─────────────────────────────────────────────
// 기본값
// ─────────────────────────────────────────────

export const DEFAULT_SETTINGS: Settings = {
    schemaVersion: 1,
    gridEnabled: true,
    gridSize: GRID_DEFAULT,
    edgeSnapEnabled: true,
    showDimensions: true,
    showLabels: true,
    theme: THEME_DEFAULT,
    surface: SURFACE_DEFAULT,
};

export const createEmptyLibrary = (): Library => ({
    schemaVersion: 1,
    customTypes: [],
    favoriteTypeIds: [],
});

// ─────────────────────────────────────────────
// 작은 검사 도우미
// ─────────────────────────────────────────────

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isInt = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value);

const isIntInRange = (value: unknown, min: number, max: number): value is number =>
    isInt(value) && value >= min && value <= max;

const isNonEmptyString = (value: unknown): value is string =>
    typeof value === 'string' && value.length > 0;

// 1자 이상 max자 이하의 이름 (공백만으로 이루어진 이름은 불가)
const isValidName = (value: unknown, max: number): value is string =>
    typeof value === 'string' && value.trim().length >= 1 && value.length <= max;

const isDateString = (value: unknown): value is string =>
    typeof value === 'string' && !Number.isNaN(Date.parse(value));

const isHexColor = (value: unknown): value is string =>
    typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);

const ROTATIONS: readonly number[] = [0, 90, 180, 270];
const OBSTACLE_KINDS: readonly string[] = ['pillar', 'builtin', 'other'];
const OPENING_KINDS: readonly string[] = ['door', 'window'];
const WALLS: readonly string[] = ['top', 'right', 'bottom', 'left'];
const HINGES: readonly string[] = ['start', 'end'];
const CATEGORIES: readonly string[] = ['bedroom', 'living', 'dining', 'office', 'storage', 'etc', 'custom'];

// 목록 안에 같은 id가 두 번 나오는지 찾음
const findDuplicateIds = (ids: string[]): string[] =>
    ids.filter((id, index) => ids.indexOf(id) !== index);

// ─────────────────────────────────────────────
// 방 문서
// ─────────────────────────────────────────────

// 방 설정(크기·구역·개구부)의 '형식'을 검사해서 RoomSpec으로 만듦. 값의 범위는 validateRoomSpec이 따로 검사
const parseRoomSpecShape = (raw: unknown, errors: string[]): RoomSpec | null => {
    if (!isRecord(raw)) {
        errors.push('방 설정 정보가 없거나 형식이 올바르지 않아요.');
        return null;
    }

    const before = errors.length;

    if (!isInt(raw.width) || !isInt(raw.depth)) {
        errors.push('방 가로·세로는 정수여야 해요.');
    }

    const obstacles: Obstacle[] = [];
    if (!Array.isArray(raw.obstacles)) {
        errors.push('배치 불가 구역 목록이 올바르지 않아요.');
    } else {
        raw.obstacles.forEach((entry, index) => {
            const name = `배치 불가 구역 ${index + 1}번`;
            if (
                !isRecord(entry) ||
                !isNonEmptyString(entry.id) ||
                ![entry.x, entry.y, entry.width, entry.depth].every(isInt) ||
                !OBSTACLE_KINDS.includes(entry.kind as string) ||
                typeof entry.label !== 'string'
            ) {
                errors.push(`${name}의 형식이 올바르지 않아요.`);
                return;
            }
            obstacles.push({
                id: entry.id,
                x: entry.x as number,
                y: entry.y as number,
                width: entry.width as number,
                depth: entry.depth as number,
                kind: entry.kind as ObstacleKind,
                label: entry.label,
            });
        });
    }

    const openings: Opening[] = [];
    if (!Array.isArray(raw.openings)) {
        errors.push('문·창문 목록이 올바르지 않아요.');
    } else {
        raw.openings.forEach((entry, index) => {
            const name = `개구부 ${index + 1}번`;
            if (
                !isRecord(entry) ||
                !isNonEmptyString(entry.id) ||
                !OPENING_KINDS.includes(entry.kind as string) ||
                !WALLS.includes(entry.wall as string) ||
                !isInt(entry.offset) ||
                !isInt(entry.width) ||
                !HINGES.includes(entry.hinge as string)
            ) {
                errors.push(`${name}의 형식이 올바르지 않아요.`);
                return;
            }
            openings.push({
                id: entry.id,
                kind: entry.kind as Opening['kind'],
                wall: entry.wall as Opening['wall'],
                offset: entry.offset,
                width: entry.width,
                hinge: entry.hinge as Opening['hinge'],
            });
        });
    }

    if (errors.length > before) return null;
    return { width: raw.width as number, depth: raw.depth as number, obstacles, openings };
};

// 가구 하나의 형식·값을 검사해서 PlacedItem으로 만듦 (문제가 있으면 errors에 담고 null)
const parseItem = (raw: unknown, index: number, errors: string[]): PlacedItem | null => {
    const label = `가구 ${index + 1}번`;

    if (!isRecord(raw)) {
        errors.push(`${label}의 형식이 올바르지 않아요.`);
        return null;
    }

    const before = errors.length;
    const need = (ok: boolean, message: string) => {
        if (!ok) errors.push(`${label}${message}`);
    };

    need(isNonEmptyString(raw.id), '의 ID가 없어요.');
    need(raw.typeId === null || typeof raw.typeId === 'string', '의 종류 정보가 올바르지 않아요.');
    need(isValidName(raw.name, FURNITURE_NAME_MAX), `의 이름은 1~${FURNITURE_NAME_MAX}자여야 해요.`);
    need(isIntInRange(raw.width, FURNITURE_MIN, FURNITURE_MAX), `의 가로는 ${FURNITURE_MIN}~${FURNITURE_MAX}cm의 정수여야 해요.`);
    need(isIntInRange(raw.depth, FURNITURE_MIN, FURNITURE_MAX), `의 세로는 ${FURNITURE_MIN}~${FURNITURE_MAX}cm의 정수여야 해요.`);
    need(isIntInRange(raw.price, 0, PRICE_MAX), `의 가격은 0~${PRICE_MAX.toLocaleString('ko-KR')}원의 정수여야 해요.`);
    need(isHexColor(raw.color), '의 색상 값이 올바르지 않아요.');
    need(typeof raw.allowOverlap === 'boolean', '의 겹침 허용 값이 올바르지 않아요.');
    need(isInt(raw.x) && isInt(raw.y), '의 위치는 정수여야 해요.');
    need(ROTATIONS.includes(raw.rotation as number), '의 회전 값은 0, 90, 180, 270 중 하나여야 해요.');
    need(typeof raw.locked === 'boolean', '의 잠금 값이 올바르지 않아요.');

    if (errors.length > before) return null;

    return {
        id: raw.id as string,
        typeId: raw.typeId as string | null,
        name: raw.name as string,
        width: raw.width as number,
        depth: raw.depth as number,
        price: raw.price as number,
        color: raw.color as string,
        allowOverlap: raw.allowOverlap as boolean,
        x: raw.x as number,
        y: raw.y as number,
        rotation: raw.rotation as Rotation,
        locked: raw.locked as boolean,
    };
};

const failed = (errors: string[]): ParseResult<RoomDocument> => ({ ok: false, errors });

// 방 문서 검증 (엄격). 성공하면 알려진 필드만 담은 새 문서를 돌려줌
// 검사 순서: 파일 종류·버전 -> 기본 정보 -> 방 설정 형식 -> 가구 형식 -> 중복 id -> 방 설정 값 -> 가구 배치 규칙
export const parseRoomDocument = (raw: unknown): ParseResult<RoomDocument> => {
    if (!isRecord(raw)) return failed(['RoomFit 방 파일이 아니에요.']);
    if (raw.app !== 'roomfit') return failed(['RoomFit에서 내보낸 파일이 아니에요.']);

    if (raw.schemaVersion !== 1) {
        return failed([
            typeof raw.schemaVersion === 'number'
                ? `지원하지 않는 파일 버전이에요 (버전 ${raw.schemaVersion}).`
                : '파일 버전 정보가 없어요.',
        ]);
    }

    const errors: string[] = [];

    if (!isNonEmptyString(raw.id)) errors.push('방 ID가 없어요.');
    if (!isValidName(raw.name, ROOM_NAME_MAX)) errors.push(`방 이름은 1~${ROOM_NAME_MAX}자여야 해요.`);
    if (!isDateString(raw.createdAt) || !isDateString(raw.updatedAt)) errors.push('생성·수정 시각이 올바르지 않아요.');
    if (!(raw.budget === null || isIntInRange(raw.budget, 0, BUDGET_MAX))) {
        errors.push(`목표 예산은 0~${BUDGET_MAX.toLocaleString('ko-KR')}원의 정수이거나 비어 있어야 해요.`);
    }

    const room = parseRoomSpecShape(raw.room, errors);

    const items: PlacedItem[] = [];
    if (!Array.isArray(raw.items)) {
        errors.push('가구 목록이 올바르지 않아요.');
    } else if (raw.items.length > MAX_ITEMS) {
        errors.push(`가구는 ${MAX_ITEMS}개까지만 놓을 수 있어요.`);
    } else {
        raw.items.forEach((entry, index) => {
            const item = parseItem(entry, index, errors);
            if (item) items.push(item);
        });
    }

    // 형식이 틀렸으면 값·배치 검사는 하지 않고 여기서 끝냄 (타입이 보장되지 않은 값을 계산에 쓰지 않기 위해)
    if (errors.length > 0 || room === null) return failed(errors);

    if (findDuplicateIds(items.map(item => item.id)).length > 0) errors.push('같은 ID의 가구가 두 개 이상 있어요.');
    if (findDuplicateIds(room.obstacles.map(o => o.id)).length > 0) errors.push('같은 ID의 배치 불가 구역이 두 개 이상 있어요.');
    if (findDuplicateIds(room.openings.map(o => o.id)).length > 0) errors.push('같은 ID의 문·창문이 두 개 이상 있어요.');
    if (errors.length > 0) return failed(errors);

    // 방 설정 값(크기 범위, 구역·개구부 규칙)
    const roomIssues = validateRoomSpec(room);
    if (roomIssues.length > 0) return failed(roomIssues);

    // 가구 배치 규칙(방 안, 막힌 영역, 겹침)
    const violations = findLayoutViolations(room, items);
    if (violations.length > 0) {
        return failed(
            violations.map(violation => {
                const index = items.findIndex(item => item.id === violation.itemId);
                return `가구 ${index + 1}번(${items[index].name})을(를) 놓을 수 없는 위치예요: ${getFailureMessage(violation.reason)}`;
            })
        );
    }

    return {
        ok: true,
        value: {
            app: 'roomfit',
            schemaVersion: 1,
            id: raw.id as string,
            name: raw.name as string,
            createdAt: raw.createdAt as string,
            updatedAt: raw.updatedAt as string,
            room,
            items,
            budget: raw.budget as number | null,
        },
    };
};

// 빈 방 문서 (방 만들기에서 사용). 현재 시각은 호출하는 쪽에서 넘김 (순수 함수 유지)
export const createEmptyDocument = (
    id: string,
    name: string,
    width: number,
    depth: number,
    nowIso: string
): RoomDocument => ({
    app: 'roomfit',
    schemaVersion: 1,
    id,
    name,
    createdAt: nowIso,
    updatedAt: nowIso,
    room: { width, depth, obstacles: [], openings: [] },
    items: [],
    budget: null,
});

// 방 목록 카드에 보여줄 요약 (저장하지 않고 문서에서 계산)
export const summarizeDocument = (doc: RoomDocument): RoomSummary => ({
    id: doc.id,
    name: doc.name,
    width: doc.room.width,
    depth: doc.room.depth,
    itemCount: doc.items.length,
    totalPrice: calcTotalPrice(doc.items),
    updatedAt: doc.updatedAt,
});

// ─────────────────────────────────────────────
// 사용자 라이브러리 (관대한 파싱)
// ─────────────────────────────────────────────

// 가구 종류 하나를 검사. 올바르지 않으면 null (라이브러리에서는 그 항목만 버림)
// 사용자 지정 가구로 읽으므로 isPreset은 항상 false로 만듦
export const parseFurnitureType = (raw: unknown): FurnitureType | null => {
    if (
        !isRecord(raw) ||
        !isNonEmptyString(raw.id) ||
        !isValidName(raw.name, FURNITURE_NAME_MAX) ||
        !CATEGORIES.includes(raw.category as string) ||
        !isIntInRange(raw.width, FURNITURE_MIN, FURNITURE_MAX) ||
        !isIntInRange(raw.depth, FURNITURE_MIN, FURNITURE_MAX) ||
        !isIntInRange(raw.price, 0, PRICE_MAX) ||
        !isHexColor(raw.color) ||
        typeof raw.allowOverlap !== 'boolean'
    ) {
        return null;
    }

    return {
        id: raw.id,
        name: raw.name,
        category: raw.category as FurnitureCategory,
        width: raw.width,
        depth: raw.depth,
        price: raw.price,
        color: raw.color,
        allowOverlap: raw.allowOverlap,
        isPreset: false,
    };
};

// 라이브러리 읽기: 잘못된 항목은 버리고, 같은 id는 먼저 나온 것만 남기고, 개수 한도를 넘으면 앞쪽만 유지
export const parseLibrary = (raw: unknown): Library => {
    const library = createEmptyLibrary();
    if (!isRecord(raw)) return library;

    if (Array.isArray(raw.customTypes)) {
        const seen = new Set<string>();
        for (const entry of raw.customTypes) {
            const type = parseFurnitureType(entry);
            if (type && !seen.has(type.id) && library.customTypes.length < MAX_CUSTOM_TYPES) {
                seen.add(type.id);
                library.customTypes.push(type);
            }
        }
    }

    if (Array.isArray(raw.favoriteTypeIds)) {
        library.favoriteTypeIds = Array.from(new Set(raw.favoriteTypeIds.filter(isNonEmptyString)));
    }

    return library;
};

// ─────────────────────────────────────────────
// 설정 (관대한 파싱)
// ─────────────────────────────────────────────

// 설정 읽기: 없거나 잘못된 값은 기본값으로 채움
export const parseSettings = (raw: unknown): Settings => {
    if (!isRecord(raw)) return { ...DEFAULT_SETTINGS };

    const pickBoolean = (value: unknown, fallback: boolean): boolean =>
        typeof value === 'boolean' ? value : fallback;

    const gridSize = (GRID_SIZES as readonly unknown[]).includes(raw.gridSize)
        ? (raw.gridSize as Settings['gridSize'])
        : DEFAULT_SETTINGS.gridSize;

    // 알 수 없는 테마 id(예전 버전의 설정, 손상된 값)는 기본 테마로
    const theme = (THEME_IDS as readonly unknown[]).includes(raw.theme) ? (raw.theme as ThemeId) : DEFAULT_SETTINGS.theme;

    const surface = (SURFACE_IDS as readonly unknown[]).includes(raw.surface) ? (raw.surface as SurfaceId) : DEFAULT_SETTINGS.surface;

    return {
        schemaVersion: 1,
        gridEnabled: pickBoolean(raw.gridEnabled, DEFAULT_SETTINGS.gridEnabled),
        gridSize,
        edgeSnapEnabled: pickBoolean(raw.edgeSnapEnabled, DEFAULT_SETTINGS.edgeSnapEnabled),
        showDimensions: pickBoolean(raw.showDimensions, DEFAULT_SETTINGS.showDimensions),
        showLabels: pickBoolean(raw.showLabels, DEFAULT_SETTINGS.showLabels),
        theme,
        surface,
    };
};
