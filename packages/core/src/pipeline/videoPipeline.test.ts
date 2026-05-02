import { describe, expect, it } from 'vitest';
import { buildPromptPlan } from './scenePlanner';
import { runSceneGeneration } from './videoPipeline';
import { createFakeModelPlugin } from '../../../testing-fixtures/src/fakeModelPlugin';

describe('scene generation pipeline', () => {
  it('builds a reviewable prompt plan with character continuity', () => {
    const plan = buildPromptPlan({
      scene: {
        id: 'scene-1',
        projectId: 'project-1',
        title: 'Opening',
        summary: 'A detective enters a neon alley',
        order: 1,
        durationSeconds: 6,
        status: 'pending',
        approved: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z'
      },
      characters: [
        {
          id: 'char-1',
          projectId: 'project-1',
          name: 'Mira',
          visualTraits: ['red coat', 'short black hair'],
          behavioralTraits: ['calm', 'observant'],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      ],
      styleBible: 'cinematic noir'
    });

    expect(plan.version).toBe(1);
    expect(plan.prompt).toContain('A detective enters a neon alley');
    expect(plan.continuity.characterRefs).toEqual(['char-1']);
    expect(plan.negativePrompt).toContain('inconsistent character identity');
  });

  it('builds deterministic prompt plans for identical continuity inputs', () => {
    const scene = {
      id: 'scene-1',
      projectId: 'project-1',
      title: 'Opening',
      summary: 'A detective enters a neon alley',
      order: 1,
      durationSeconds: 6,
      status: 'pending' as const,
      approved: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    };
    const mira = {
      id: 'char-1',
      projectId: 'project-1',
      name: 'Mira',
      visualTraits: ['red coat', 'short black hair'],
      behavioralTraits: ['calm', 'observant'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    };
    const atlas = {
      id: 'char-2',
      projectId: 'project-1',
      name: 'Atlas',
      visualTraits: ['silver eyes', 'black jacket'],
      behavioralTraits: ['protective', 'precise'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    };

    const first = buildPromptPlan({ scene, characters: [atlas, mira], styleBible: 'cinematic noir' });
    const second = buildPromptPlan({ scene, characters: [mira, atlas], styleBible: 'cinematic noir' });

    expect(first.id).toBe(second.id);
    expect(first.prompt).toBe(second.prompt);
    expect(first.continuity.characterRefs).toEqual(['char-1', 'char-2']);
  });

  it('generates a scene through a deterministic local model and records provenance', async () => {
    const plugin = createFakeModelPlugin();

    const result = await runSceneGeneration({
      job: { id: 'job-1', projectId: 'project-1', sceneId: 'scene-1', modelId: plugin.manifest.id },
      scene: {
        id: 'scene-1',
        projectId: 'project-1',
        title: 'Opening',
        summary: 'A detective enters a neon alley',
        order: 1,
        durationSeconds: 6,
        status: 'pending',
        approved: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z'
      },
      characters: [],
      model: plugin,
      outputDir: 'memory://project-1/scenes/scene-1'
    });

    expect(result.asset.kind).toBe('video');
    expect(result.asset.provenance.sourceJobId).toBe('job-1');
    expect(result.runManifest.model.pluginId).toBe('fake-local-video-model');
    expect(result.runManifest.promptPlanId).toBe(result.promptPlan.id);
  });
});
