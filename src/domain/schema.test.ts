// src/domain/schema.test.ts
// 저장 데이터 검증(방 문서·라이브러리·설정)이 정상 데이터는 통과시키고 잘못된 데이터는 이유와 함께 막는지 검사
import { describe, it, expect } from 'vitest';
import {
    parseRoomDocument,
    parseLibrary,
    parseSettings,
    parseFurnitureType,
    createEmptyDocument,
    summarizeDocument,
    DEFAULT_SETTINGS,
} from './schema';
import { BUDGET_MAX, MAX_CUSTOM_TYPES, MAX_ITEMS } from './constants';
import { makeDocument, makeItem, makeObstacle, makeOpening, makeRoom } from './testFactories';

// 정상 문서: 가구 2개, 구역 1개, 문 1개
const validDocument = () =>
    makeDocument({
        items: [makeItem({ id: 'a', x: 0, y: 0 }), makeItem({ id: 'b', x: 200, y: 100 })],
        budget: 1000000,
        room: makeRoom({
            obstacles: [makeObstacle({ id: 'o1', x: 300, y: 200, width: 100, depth: 100 })],
            openings: [makeOpening({ id: 'd1', wall: 'bottom', offset: 50, width: 90 })],
        }),
    });

// JSON 파일을 읽은 것처럼 한 번 직렬화했다가 되돌린 순수 데이터
const asRaw = (): Record<string, unknown> => JSON.parse(JSON.stringify(validDocument()));

// raw의 path 위치 값을 바꿈: setPath(raw, ['items', 0, 'price'], '만원')
const setPath = (target: unknown, path: (string | number)[], value: unknown): void => {
    let current = target as Record<string | number, unknown>;
    for (const key of path.slice(0, -1)) current = current[key] as Record<string | number, unknown>;
    current[path[path.length - 1]] = value;
};

// 문서의 한 곳만 바꿔서 검증한 결과
const parseWith = (path: (string | number)[], value: unknown) => {
    const raw = asRaw();
    setPath(raw, path, value);
    return parseRoomDocument(raw);
};

// 실패 결과에서 오류 목록을 꺼냄 (성공이면 테스트가 바로 실패하도록)
const errorsOf = (result: ReturnType<typeof parseRoomDocument>): string[] => {
    if (result.ok) throw new Error('실패해야 하는데 성공했어요');
    return result.errors;
};

describe('parseRoomDocument - 정상 데이터', () => {
    it('정상 문서는 통과하고 값이 그대로 보존된다', () => {
        const result = parseRoomDocument(asRaw());

        expect(result.ok).toBe(true);
        if (result.ok) expect(result.value).toEqual(validDocument());
    });

    it('알 수 없는 추가 필드는 버린다', () => {
        const raw = asRaw();
        raw.extra = 'x';
        setPath(raw, ['items', 0, 'extra'], 'y');
        const result = parseRoomDocument(raw);

        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(result.value).not.toHaveProperty('extra');
            expect(result.value.items[0]).not.toHaveProperty('extra');
        }
    });

    it('가구가 없는 빈 방, 예산이 없는 방도 통과한다', () => {
        expect(parseRoomDocument(JSON.parse(JSON.stringify(makeDocument()))).ok).toBe(true);
    });

    it('러그가 소파 위에 놓인 배치는 통과한다', () => {
        const doc = makeDocument({
            items: [
                makeItem({ id: 'sofa', x: 0, y: 0, width: 200, depth: 90 }),
                makeItem({ id: 'rug', allowOverlap: true, x: 0, y: 0, width: 200, depth: 140 }),
            ],
        });
        expect(parseRoomDocument(JSON.parse(JSON.stringify(doc))).ok).toBe(true);
    });
});

describe('parseRoomDocument - 파일 종류와 버전', () => {
    it('객체가 아니면 RoomFit 파일이 아니라고 알려 준다', () => {
        for (const raw of [null, undefined, '텍스트', 123, [], true]) {
            const errors = errorsOf(parseRoomDocument(raw));
            expect(errors).toHaveLength(1);
            expect(errors[0]).toContain('방 파일이 아니에요');
        }
    });

    it('app 값이 다르면 거부한다', () => {
        expect(errorsOf(parseWith(['app'], 'other'))[0]).toContain('RoomFit에서 내보낸 파일이 아니에요');
    });

    it('지원하지 않는 버전이면 그 버전을 알려 준다', () => {
        const errors = errorsOf(parseWith(['schemaVersion'], 2));
        expect(errors[0]).toContain('지원하지 않는 파일 버전');
        expect(errors[0]).toContain('2');
    });

    it('버전 정보가 없으면 그렇게 알려 준다', () => {
        expect(errorsOf(parseWith(['schemaVersion'], undefined))[0]).toContain('버전 정보가 없어요');
    });
});

describe('parseRoomDocument - 기본 정보', () => {
    it('id가 없으면 실패', () => {
        expect(errorsOf(parseWith(['id'], ''))[0]).toContain('ID');
    });

    it('방 이름: 1~30자는 통과, 빈 이름·공백뿐인 이름·31자는 실패', () => {
        expect(parseWith(['name'], '가'.repeat(30)).ok).toBe(true);
        expect(parseWith(['name'], 'a').ok).toBe(true);
        expect(parseWith(['name'], '').ok).toBe(false);
        expect(parseWith(['name'], '   ').ok).toBe(false);
        expect(parseWith(['name'], '가'.repeat(31)).ok).toBe(false);
    });

    it('날짜가 올바르지 않으면 실패', () => {
        expect(parseWith(['createdAt'], '날짜아님').ok).toBe(false);
        expect(parseWith(['updatedAt'], 12345).ok).toBe(false);
    });

    it('예산: 비움(null)·0·상한은 통과, 음수·소수·문자열·상한 초과는 실패', () => {
        expect(parseWith(['budget'], null).ok).toBe(true);
        expect(parseWith(['budget'], 0).ok).toBe(true);
        expect(parseWith(['budget'], BUDGET_MAX).ok).toBe(true);
        expect(parseWith(['budget'], -1).ok).toBe(false);
        expect(parseWith(['budget'], 1.5).ok).toBe(false);
        expect(parseWith(['budget'], '100').ok).toBe(false);
        expect(parseWith(['budget'], BUDGET_MAX + 1).ok).toBe(false);
    });
});

describe('parseRoomDocument - 방 설정', () => {
    it('방 설정이 없으면 실패', () => {
        expect(errorsOf(parseWith(['room'], undefined))[0]).toContain('방 설정');
    });

    it('방 크기가 범위를 벗어나면 이유를 알려 준다', () => {
        expect(errorsOf(parseWith(['room', 'width'], 99))[0]).toContain('방 가로');
        expect(errorsOf(parseWith(['room', 'depth'], 2001))[0]).toContain('방 세로');
    });

    it('방 크기가 정수가 아니면 실패', () => {
        expect(parseWith(['room', 'width'], 400.5).ok).toBe(false);
        expect(parseWith(['room', 'width'], '400').ok).toBe(false);
    });

    it('구역의 종류나 형식이 틀리면 몇 번째 구역인지 알려 준다', () => {
        expect(errorsOf(parseWith(['room', 'obstacles', 0, 'kind'], 'wall'))[0]).toContain('배치 불가 구역 1번');
        expect(errorsOf(parseWith(['room', 'obstacles', 0, 'label'], 123))[0]).toContain('배치 불가 구역 1번');
    });

    it('방 밖으로 나간 구역은 이유와 함께 거부한다', () => {
        const errors = errorsOf(parseWith(['room', 'obstacles', 0, 'x'], 350));
        expect(errors[0]).toContain('배치 불가 구역 1번');
        expect(errors[0]).toContain('방 밖');
    });

    it('개구부의 벽·형식이 틀리면 몇 번째 개구부인지 알려 준다', () => {
        expect(errorsOf(parseWith(['room', 'openings', 0, 'wall'], 'ceiling'))[0]).toContain('개구부 1번');
        expect(errorsOf(parseWith(['room', 'openings', 0, 'hinge'], 'middle'))[0]).toContain('개구부 1번');
    });

    it('개구부 값이 범위를 벗어나면 이유를 알려 준다 (문 너비 59)', () => {
        expect(errorsOf(parseWith(['room', 'openings', 0, 'width'], 59))[0]).toContain('너비');
    });

    it('같은 id의 구역·개구부·가구는 거부한다', () => {
        const duplicatedObstacle = asRaw();
        setPath(duplicatedObstacle, ['room', 'obstacles'], [
            makeObstacle({ id: 'x', x: 0, y: 200, width: 50, depth: 50 }),
            makeObstacle({ id: 'x', x: 100, y: 200, width: 50, depth: 50 }),
        ]);
        expect(errorsOf(parseRoomDocument(duplicatedObstacle))[0]).toContain('같은 ID');

        expect(errorsOf(parseWith(['items', 1, 'id'], 'a'))[0]).toContain('같은 ID의 가구');
    });
});

describe('parseRoomDocument - 가구', () => {
    it('가구 목록이 배열이 아니면 실패', () => {
        expect(errorsOf(parseWith(['items'], 'none'))[0]).toContain('가구 목록');
    });

    it('가구가 200개를 넘으면 실패', () => {
        const tooMany = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => makeItem({ id: `i${i}` }));
        expect(errorsOf(parseWith(['items'], tooMany))[0]).toContain(`${MAX_ITEMS}개`);
    });

    it('가격: 0·상한은 통과, 음수·소수·문자열·상한 초과는 실패', () => {
        expect(parseWith(['items', 0, 'price'], 0).ok).toBe(true);
        expect(parseWith(['items', 0, 'price'], 100_000_000).ok).toBe(true);
        expect(errorsOf(parseWith(['items', 0, 'price'], -1))[0]).toContain('가구 1번의 가격');
        expect(parseWith(['items', 0, 'price'], 10.5).ok).toBe(false);
        expect(parseWith(['items', 0, 'price'], '만원').ok).toBe(false);
        expect(parseWith(['items', 0, 'price'], 100_000_001).ok).toBe(false);
    });

    it('크기: 10~500은 통과, 9·501은 실패', () => {
        // 500cm 가구가 들어갈 수 있도록 방을 600×600으로 키워서 '크기 범위'만 검사
        const withBigRoom = (path: (string | number)[], value: unknown) => {
            const raw = asRaw();
            setPath(raw, ['room', 'width'], 600);
            setPath(raw, ['room', 'depth'], 600);
            setPath(raw, path, value);
            return parseRoomDocument(raw);
        };

        expect(withBigRoom(['items', 0, 'width'], 10).ok).toBe(true);
        expect(withBigRoom(['items', 0, 'width'], 500).ok).toBe(true);
        expect(withBigRoom(['items', 0, 'depth'], 500).ok).toBe(true);
        expect(withBigRoom(['items', 0, 'width'], 9).ok).toBe(false);
        expect(withBigRoom(['items', 0, 'depth'], 501).ok).toBe(false);
    });

    it('이름: 20자는 통과, 빈 이름·21자는 실패', () => {
        expect(parseWith(['items', 0, 'name'], '가'.repeat(20)).ok).toBe(true);
        expect(parseWith(['items', 0, 'name'], '').ok).toBe(false);
        expect(parseWith(['items', 0, 'name'], '가'.repeat(21)).ok).toBe(false);
    });

    it('색상은 #rrggbb 형식이어야 한다', () => {
        expect(parseWith(['items', 0, 'color'], '#A5B4FC').ok).toBe(true);
        expect(parseWith(['items', 0, 'color'], 'red').ok).toBe(false);
        expect(parseWith(['items', 0, 'color'], '#fff').ok).toBe(false);
    });

    it('회전은 0·90·180·270만 허용한다', () => {
        expect(parseWith(['items', 0, 'rotation'], 90).ok).toBe(true);
        expect(errorsOf(parseWith(['items', 0, 'rotation'], 45))[0]).toContain('회전');
    });

    it('겹침 허용·잠금은 true/false여야 하고, 위치는 정수여야 한다', () => {
        expect(parseWith(['items', 0, 'allowOverlap'], 'no').ok).toBe(false);
        expect(parseWith(['items', 0, 'locked'], undefined).ok).toBe(false);
        expect(parseWith(['items', 0, 'x'], 10.5).ok).toBe(false);
    });

    it('종류 id(typeId)는 문자열이거나 null이어야 한다', () => {
        expect(parseWith(['items', 0, 'typeId'], 'bed-single').ok).toBe(true);
        expect(parseWith(['items', 0, 'typeId'], 123).ok).toBe(false);
    });

    it('여러 곳이 틀리면 하나만이 아니라 모두 알려 준다', () => {
        const raw = asRaw();
        setPath(raw, ['items', 0, 'price'], -1);
        setPath(raw, ['items', 1, 'rotation'], 45);
        const errors = errorsOf(parseRoomDocument(raw));

        expect(errors.length).toBeGreaterThanOrEqual(2);
        expect(errors.some(e => e.includes('가구 1번'))).toBe(true);
        expect(errors.some(e => e.includes('가구 2번'))).toBe(true);
    });
});

describe('parseRoomDocument - 배치 규칙', () => {
    it('방 밖에 있는 가구는 몇 번째 가구인지, 이름과 이유를 함께 알려 준다', () => {
        const errors = errorsOf(parseWith(['items', 0, 'x'], 350)); // 오른쪽 끝 450

        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain('가구 1번');
        expect(errors[0]).toContain('테스트 가구');
        expect(errors[0]).toContain('방 밖');
    });

    it('막힌 영역에 겹친 가구는 거부한다', () => {
        const raw = asRaw();
        setPath(raw, ['items', 0, 'x'], 310);
        setPath(raw, ['items', 0, 'y'], 220);
        setPath(raw, ['items', 0, 'width'], 80);
        expect(errorsOf(parseRoomDocument(raw))[0]).toContain('배치 불가 구역');
    });

    it('서로 겹친 가구는 둘 다 알려 준다', () => {
        const raw = asRaw();
        setPath(raw, ['items', 1, 'x'], 50); // b(100×50)를 a(0,0,100×50)와 겹치는 (50,20)으로 옮김
        setPath(raw, ['items', 1, 'y'], 20);
        const errors = errorsOf(parseRoomDocument(raw));

        expect(errors).toHaveLength(2);
        expect(errors[0]).toContain('가구 1번');
        expect(errors[1]).toContain('가구 2번');
        expect(errors[0]).toContain('겹쳐서');
    });

    it('형식 오류가 있으면 배치 검사는 하지 않는다', () => {
        const raw = asRaw();
        setPath(raw, ['items', 0, 'price'], '만원'); // 형식 오류
        setPath(raw, ['items', 0, 'x'], 350); // 방 밖이기도 함
        const errors = errorsOf(parseRoomDocument(raw));

        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain('가격');
    });
});

describe('createEmptyDocument / summarizeDocument', () => {
    it('빈 방 문서를 만들고, 그 문서는 검증을 통과한다', () => {
        const doc = createEmptyDocument('r1', '내 방', 360, 600, '2026-12-09T01:00:00.000Z');

        expect(doc).toEqual({
            app: 'roomfit',
            schemaVersion: 1,
            id: 'r1',
            name: '내 방',
            createdAt: '2026-12-09T01:00:00.000Z',
            updatedAt: '2026-12-09T01:00:00.000Z',
            room: { width: 360, depth: 600, obstacles: [], openings: [] },
            items: [],
            budget: null,
        });
        expect(parseRoomDocument(JSON.parse(JSON.stringify(doc))).ok).toBe(true);
    });

    it('목록용 요약을 계산한다', () => {
        const doc = makeDocument({
            id: 'r1',
            name: '내 방',
            updatedAt: '2026-12-09T05:00:00.000Z',
            room: makeRoom({ width: 360, depth: 600 }),
            items: [makeItem({ id: 'a', price: 250000 }), makeItem({ id: 'b', x: 200, y: 100, price: 60000 })],
        });

        expect(summarizeDocument(doc)).toEqual({
            id: 'r1',
            name: '내 방',
            width: 360,
            depth: 600,
            itemCount: 2,
            totalPrice: 310000,
            updatedAt: '2026-12-09T05:00:00.000Z',
        });
    });
});

describe('parseFurnitureType / parseLibrary', () => {
    const type = (overrides: Record<string, unknown> = {}) => ({
        id: 'c1',
        name: '벙커침대',
        category: 'custom',
        width: 100,
        depth: 210,
        price: 350000,
        color: '#A5B4FC',
        allowOverlap: false,
        isPreset: false,
        ...overrides,
    });

    it('정상 가구 종류는 통과하고, isPreset은 항상 false로 읽는다', () => {
        expect(parseFurnitureType(type())).toEqual(type());
        expect(parseFurnitureType(type({ isPreset: true }))?.isPreset).toBe(false);
    });

    it('범위·형식이 틀린 가구 종류는 null', () => {
        expect(parseFurnitureType(type({ width: 9 }))).toBeNull();
        expect(parseFurnitureType(type({ price: -1 }))).toBeNull();
        expect(parseFurnitureType(type({ color: 'blue' }))).toBeNull();
        expect(parseFurnitureType(type({ category: 'unknown' }))).toBeNull();
        expect(parseFurnitureType(type({ name: '' }))).toBeNull();
        expect(parseFurnitureType('가구')).toBeNull();
        expect(parseFurnitureType(null)).toBeNull();
    });

    it('객체가 아니거나 비어 있으면 빈 라이브러리', () => {
        const empty = { schemaVersion: 1, customTypes: [], favoriteTypeIds: [] };
        for (const raw of [null, undefined, 'text', 5, [], {}]) {
            expect(parseLibrary(raw)).toEqual(empty);
        }
    });

    it('정상 라이브러리는 그대로 읽는다', () => {
        const lib = parseLibrary({ schemaVersion: 1, customTypes: [type()], favoriteTypeIds: ['bed-single', 'c1'] });

        expect(lib.customTypes).toEqual([type()]);
        expect(lib.favoriteTypeIds).toEqual(['bed-single', 'c1']);
    });

    it('잘못된 항목만 버리고 나머지는 살린다', () => {
        const lib = parseLibrary({
            customTypes: [type({ id: 'ok1' }), type({ id: 'bad', width: 1 }), '쓰레기', type({ id: 'ok2' })],
            favoriteTypeIds: ['a', 123, '', null, 'b'],
        });

        expect(lib.customTypes.map(t => t.id)).toEqual(['ok1', 'ok2']);
        expect(lib.favoriteTypeIds).toEqual(['a', 'b']);
    });

    it('같은 id는 먼저 나온 것만 남기고, 즐겨찾기의 중복도 합친다', () => {
        const lib = parseLibrary({
            customTypes: [type({ id: 'x', name: '첫째' }), type({ id: 'x', name: '둘째' })],
            favoriteTypeIds: ['a', 'a', 'b'],
        });

        expect(lib.customTypes).toHaveLength(1);
        expect(lib.customTypes[0].name).toBe('첫째');
        expect(lib.favoriteTypeIds).toEqual(['a', 'b']);
    });

    it('사용자 지정 가구는 100개까지만 읽는다', () => {
        const many = Array.from({ length: MAX_CUSTOM_TYPES + 20 }, (_, i) => type({ id: `c${i}` }));
        expect(parseLibrary({ customTypes: many }).customTypes).toHaveLength(MAX_CUSTOM_TYPES);
    });

    it('목록이 배열이 아니면 무시한다', () => {
        const lib = parseLibrary({ customTypes: 'x', favoriteTypeIds: { a: 1 } });
        expect(lib).toEqual({ schemaVersion: 1, customTypes: [], favoriteTypeIds: [] });
    });
});

describe('parseSettings', () => {
    it('없거나 객체가 아니면 기본값이고, 기본값 객체 자체를 돌려주지는 않는다', () => {
        for (const raw of [undefined, null, 'x', 1, []]) {
            const settings = parseSettings(raw);
            expect(settings).toEqual(DEFAULT_SETTINGS);
            expect(settings).not.toBe(DEFAULT_SETTINGS);
        }
    });

    it('기본값: 격자 켬, 10cm, 가장자리 자석 켬, 치수·이름 표시 켬, 청록 테마, 밝은 화면', () => {
        expect(DEFAULT_SETTINGS).toEqual({
            schemaVersion: 1,
            gridEnabled: true,
            gridSize: 10,
            edgeSnapEnabled: true,
            showDimensions: true,
            showLabels: true,
            theme: 'teal',
            surface: 'light',
        });
    });

    it('올바른 값은 그대로 읽는다', () => {
        const settings = parseSettings({
            gridEnabled: false,
            gridSize: 50,
            edgeSnapEnabled: false,
            showDimensions: false,
            showLabels: false,
            theme: 'wood',
            surface: 'dark',
        });

        expect(settings).toEqual({
            schemaVersion: 1,
            gridEnabled: false,
            gridSize: 50,
            edgeSnapEnabled: false,
            showDimensions: false,
            showLabels: false,
            theme: 'wood',
            surface: 'dark',
        });
    });

    it('격자 간격은 5·10·50만 허용하고 나머지는 기본값(10)이 된다', () => {
        expect(parseSettings({ gridSize: 5 }).gridSize).toBe(5);
        expect(parseSettings({ gridSize: 7 }).gridSize).toBe(10);
        expect(parseSettings({ gridSize: '50' }).gridSize).toBe(10);
    });

    it('일부만 있거나 타입이 틀린 값은 그 항목만 기본값으로 채운다', () => {
        const settings = parseSettings({ gridEnabled: false, showLabels: 'yes', edgeSnapEnabled: 1 });

        expect(settings.gridEnabled).toBe(false);
        expect(settings.showLabels).toBe(true);
        expect(settings.edgeSnapEnabled).toBe(true);
    });

    it('색 테마는 목록에 있는 id만 허용하고, 없거나 모르는 값이면 기본(청록)이 된다', () => {
        expect(parseSettings({ theme: 'pink' }).theme).toBe('pink');
        expect(parseSettings({ theme: 'neon' }).theme).toBe('teal');
        expect(parseSettings({ theme: 3 }).theme).toBe('teal');
        expect(parseSettings({}).theme).toBe('teal');
    });

    it('화면 스타일도 목록에 있는 id만 허용하고, 없거나 모르는 값이면 밝게(light)가 된다', () => {
        expect(parseSettings({ surface: 'dark' }).surface).toBe('dark');
        expect(parseSettings({ surface: 'tint' }).surface).toBe('tint');
        expect(parseSettings({ surface: 'neon' }).surface).toBe('light');
        expect(parseSettings({}).surface).toBe('light');
    });
});
