import type { Character } from '../../core/src/domain/character';
import type { Scene } from '../../core/src/domain/scene';
const fixtureTimestamp = '2026-01-01T00:00:00.000Z';
export const sampleScenes: Scene[] = [
  { id: 'scene-1', projectId: 'project-1', title: 'Opening', summary: 'A detective enters a neon alley', order: 1, durationSeconds: 6, status: 'pending', approved: false, createdAt: fixtureTimestamp, updatedAt: fixtureTimestamp },
  { id: 'scene-2', projectId: 'project-1', title: 'Discovery', summary: 'A hidden signal appears on a rain-soaked wall', order: 2, durationSeconds: 5, status: 'pending', approved: false, createdAt: fixtureTimestamp, updatedAt: fixtureTimestamp }
];
export const sampleCharacters: Character[] = [{ id: 'char-1', projectId: 'project-1', name: 'Mira', visualTraits: ['red coat'], behavioralTraits: ['calm'], createdAt: fixtureTimestamp, updatedAt: fixtureTimestamp }];
