// src/data/templates.test.ts
// 시작 템플릿 4종이 모두 '유효한 방'인지(검증을 통과하는지) 검사
import { describe, it, expect } from 'vitest';
import { TEMPLATES, getTemplateById, instantiateTemplate } from './templates';
import { getPresetById } from './presets';
import { validateRoomSpec } from '../domain/room';
import { findLayoutViolations } from '../domain/placement';
import { createEmptyDocument, parseRoomDocument } from '../domain/schema';
import { calcOccupancyPercent } from '../domain/pricing';

// 테스트용 순번 ID 생성기: 'id-1', 'id-2', ...
const sequentialIds = () => {
    let n = 0;
    return () => `id-${++n}`;
};

describe('TEMPLATES', () => {
    it('원룸, 거실, 침실, L자 거실 4종이다', () => {
        expect(TEMPLATES.map(t => t.id)).toEqual(['studio', 'living', 'bedroom', 'l-living']);
        expect(TEMPLATES.map(t => t.name)).toEqual(['원룸', '거실', '침실', 'L자 거실']);
    });

    it('시작 가구가 모두 실제 프리셋을 가리킨다', () => {
        for (const template of TEMPLATES) {
            for (const seed of template.items) {
                expect(getPresetById(seed.typeId), `${template.id}: ${seed.typeId}`).toBeDefined();
            }
        }
    });

    it('이름·설명이 비어 있지 않다', () => {
        for (const template of TEMPLATES) {
            expect(template.name.length).toBeGreaterThan(0);
            expect(template.description.length).toBeGreaterThan(0);
        }
    });

    it('L자 거실은 오른쪽 아래 모서리가 배치 불가 구역으로 잘려 있다', () => {
        const l = getTemplateById('l-living');
        expect(l?.room.obstacles).toHaveLength(1);
        expect(l?.room.obstacles[0]).toMatchObject({ x: 300, y: 300, width: 200, depth: 200, label: '잘린 모서리' });
    });
});

describe('템플릿 유효성 (모든 템플릿이 규칙을 지켜야 함)', () => {
    for (const template of TEMPLATES) {
        describe(template.name, () => {
            const { room, items } = instantiateTemplate(template, sequentialIds());

            it('방 설정이 올바르다', () => {
                expect(validateRoomSpec(room)).toEqual([]);
            });

            it('시작 가구가 방 안, 막힌 영역 밖이고 서로 겹치지 않는다', () => {
                expect(findLayoutViolations(room, items)).toEqual([]);
            });

            it('저장 데이터 검증(parseRoomDocument)도 통과한다', () => {
                const doc = {
                    ...createEmptyDocument('r1', template.name, room.width, room.depth, '2026-12-10T00:00:00.000Z'),
                    room,
                    items,
                };
                expect(parseRoomDocument(JSON.parse(JSON.stringify(doc))).ok).toBe(true);
            });

            it('점유율이 0%보다 크고 100% 미만이다 (가구가 실제로 놓여 있고 방이 꽉 차지 않음)', () => {
                const occupancy = calcOccupancyPercent(room, items);
                expect(occupancy).toBeGreaterThan(0);
                expect(occupancy).toBeLessThan(100);
            });

            it('겹침 허용 가구(러그)는 목록 맨 앞(맨 아래에 그려짐)에 있다', () => {
                const firstNonRug = items.findIndex(item => !item.allowOverlap);
                const lastRug = items.map(item => item.allowOverlap).lastIndexOf(true);
                if (lastRug >= 0) expect(lastRug).toBeLessThan(firstNonRug);
            });
        });
    }
});

describe('instantiateTemplate', () => {
    const studio = getTemplateById('studio')!;

    it('구역·개구부·가구 모두에 새 ID를 부여하고 서로 겹치지 않는다', () => {
        const { room, items } = instantiateTemplate(studio, sequentialIds());
        const ids = [...room.obstacles.map(o => o.id), ...room.openings.map(o => o.id), ...items.map(i => i.id)];

        expect(ids.every(id => id.startsWith('id-'))).toBe(true);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('가구는 프리셋의 이름·가격·크기를 복사하고 종류 id를 기억한다', () => {
        const { items } = instantiateTemplate(studio, sequentialIds());
        const bed = items.find(item => item.typeId === 'bed-single');

        expect(bed).toMatchObject({ name: '싱글 침대', price: 250000, width: 110, depth: 210, x: 250, y: 0, locked: false });
    });

    it('템플릿 원본과 객체를 공유하지 않는다 (만든 방을 고쳐도 템플릿은 그대로)', () => {
        const before = JSON.stringify(studio);
        const { room } = instantiateTemplate(studio, sequentialIds());
        room.width = 999;
        room.openings[0].offset = 999;

        expect(JSON.stringify(studio)).toBe(before);
    });

    it('회전이 지정된 가구(TV장 180도)는 그 회전을 유지한다', () => {
        const living = getTemplateById('living')!;
        const { items } = instantiateTemplate(living, sequentialIds());

        expect(items.find(item => item.typeId === 'tv-stand')?.rotation).toBe(180);
    });

    it('같은 템플릿으로 두 번 만들어도 서로 독립적이다', () => {
        const a = instantiateTemplate(studio, sequentialIds());
        const b = instantiateTemplate(studio, sequentialIds());

        expect(a).toEqual(b);
        expect(a.items).not.toBe(b.items);
        expect(a.room.openings).not.toBe(b.room.openings);
    });
});

describe('getTemplateById', () => {
    it('id로 찾고, 없으면 undefined', () => {
        expect(getTemplateById('bedroom')?.name).toBe('침실');
        expect(getTemplateById('없음')).toBeUndefined();
    });
});
