// src/data/templates.ts
// 주요 기능: 방 만들기에서 고를 수 있는 시작 템플릿 4종 (원룸, 거실, 침실, L자 거실)
// 적용 개념: 정적 데이터, 씨앗(seed) 데이터를 실제 데이터로 바꾸는 함수
// 상호작용 연계: NewRoomPage(템플릿 카드·미리보기, 방 생성)가 사용. 템플릿으로 만든 방은 이후 자유롭게 편집 가능.
//
// [규칙 - 요구사항_명세서.md FR-ROOM-02]
//   - 모든 템플릿은 배치 규칙을 지키는 '유효한 상태'여야 함 -> templates.test.ts가 자동으로 검증
//   - 시작 가구는 프리셋의 이름·크기·가격을 복사해서 만듦 (좌표 x, y = 점유 영역의 왼쪽 위, cm)
//   - 러그(겹침 허용)는 다른 가구 아래에 그려지도록 목록 맨 앞에 둠

import type { Obstacle, Opening, PlacedItem, Rotation, RoomSpec } from '../types/domain';
import { createItemFromType } from '../domain/furniture';
import { getPresetById } from './presets';

// 템플릿에 들어 있는 시작 가구: 어떤 프리셋을 어디에 놓을지만 적은 '씨앗' 데이터
interface TemplateItemSeed {
    typeId: string; // data/presets.ts 의 프리셋 id
    x: number;
    y: number;
    rotation?: Rotation; // 기본 0. 앞면이 아래를 보는 방향이 0도
}

export interface RoomTemplate {
    id: string;
    name: string;
    description: string;
    room: RoomSpec; // 구역·개구부의 id는 템플릿 안에서만 쓰는 임시 값 (방을 만들 때 새로 부여)
    items: TemplateItemSeed[];
}

export const TEMPLATES: RoomTemplate[] = [
    {
        id: 'studio',
        name: '원룸',
        description: '침대와 책상이 있는 작은 원룸 (360×600cm)',
        room: {
            width: 360,
            depth: 600,
            obstacles: [],
            openings: [
                { id: 'door', kind: 'door', wall: 'bottom', offset: 40, width: 90, hinge: 'start' },
                { id: 'window', kind: 'window', wall: 'top', offset: 105, width: 150, hinge: 'start' },
            ],
        },
        items: [
            { typeId: 'rug-small', x: 130, y: 300 },
            { typeId: 'bed-single', x: 250, y: 0 },
            { typeId: 'desk-120', x: 0, y: 0 },
            { typeId: 'office-chair', x: 32, y: 70 },
            { typeId: 'wardrobe', x: 0, y: 220 },
            { typeId: 'fridge', x: 290, y: 525 },
        ],
    },
    {
        id: 'living',
        name: '거실',
        description: '소파와 TV장이 있는 거실 (450×550cm)',
        room: {
            width: 450,
            depth: 550,
            obstacles: [],
            openings: [
                { id: 'door', kind: 'door', wall: 'left', offset: 60, width: 90, hinge: 'start' },
                { id: 'window', kind: 'window', wall: 'top', offset: 125, width: 200, hinge: 'start' },
            ],
        },
        items: [
            { typeId: 'rug-large', x: 125, y: 160 },
            { typeId: 'sofa-3', x: 120, y: 30 },
            { typeId: 'coffee-table', x: 175, y: 200 },
            { typeId: 'tv-stand', x: 150, y: 510, rotation: 180 },
            { typeId: 'bookshelf', x: 360, y: 10 },
            { typeId: 'plant', x: 400, y: 490 },
        ],
    },
    {
        id: 'bedroom',
        name: '침실',
        description: '퀸 침대와 옷장이 있는 침실 (330×380cm)',
        room: {
            width: 330,
            depth: 380,
            obstacles: [],
            openings: [
                { id: 'door', kind: 'door', wall: 'bottom', offset: 30, width: 90, hinge: 'start' },
                { id: 'window', kind: 'window', wall: 'right', offset: 100, width: 150, hinge: 'start' },
            ],
        },
        items: [
            { typeId: 'bed-queen', x: 80, y: 0 },
            { typeId: 'nightstand', x: 30, y: 0 },
            { typeId: 'nightstand', x: 255, y: 0 },
            { typeId: 'wardrobe', x: 210, y: 320 },
            { typeId: 'dresser', x: 0, y: 240 },
        ],
    },
    {
        id: 'l-living',
        name: 'L자 거실',
        description: '오른쪽 아래 모서리가 잘린 L자 모양 거실 (500×500cm)',
        room: {
            width: 500,
            depth: 500,
            obstacles: [
                { id: 'corner', x: 300, y: 300, width: 200, depth: 200, kind: 'other', label: '잘린 모서리' },
            ],
            openings: [
                { id: 'door', kind: 'door', wall: 'bottom', offset: 40, width: 90, hinge: 'start' },
                { id: 'window', kind: 'window', wall: 'top', offset: 150, width: 200, hinge: 'start' },
            ],
        },
        items: [
            { typeId: 'rug-large', x: 130, y: 150 },
            { typeId: 'sofa-3', x: 150, y: 20 },
            { typeId: 'coffee-table', x: 180, y: 190 },
            { typeId: 'tv-stand', x: 60, y: 360, rotation: 180 },
        ],
    },
];

export const getTemplateById = (id: string): RoomTemplate | undefined =>
    TEMPLATES.find(template => template.id === id);

// 템플릿을 실제 방 데이터로 바꿈: 구역·개구부·가구에 새 ID를 부여하고, 가구는 프리셋 정보를 복사해서 만듦
// newId: ID를 만들어 주는 함수 (화면에서는 createId, 테스트에서는 순번 생성기를 넘김)
// 반환값은 템플릿 원본과 객체를 공유하지 않음 -> 만든 방을 고쳐도 템플릿은 그대로
export const instantiateTemplate = (
    template: RoomTemplate,
    newId: () => string
): { room: RoomSpec; items: PlacedItem[] } => {
    const obstacles: Obstacle[] = template.room.obstacles.map(obstacle => ({ ...obstacle, id: newId() }));
    const openings: Opening[] = template.room.openings.map(opening => ({ ...opening, id: newId() }));

    const items = template.items.map(seed => {
        const type = getPresetById(seed.typeId);
        if (!type) throw new Error(`템플릿 "${template.id}"에 없는 프리셋이 있어요: ${seed.typeId}`);
        return createItemFromType(type, newId(), seed.x, seed.y, seed.rotation ?? 0);
    });

    return { room: { width: template.room.width, depth: template.room.depth, obstacles, openings }, items };
};
