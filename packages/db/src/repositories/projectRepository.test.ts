import { describe, expect, it } from 'vitest';
import { openProjectDatabase } from '../database';
import { SqliteProjectRepository } from './projectRepository';

const baseProject = {
  id: 'project-test',
  title: 'Test Project',
  description: 'A local-first project',
  status: 'draft' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  settings: {
    language: 'EN-US',
    aspectRatio: '16:9',
    resolution: '1024x576',
    seed: 1234,
    stylePreset: 'cinematic'
  },
  scripts: [],
  characters: [],
  scenes: [],
  chatMessages: [],
  promptRuns: []
};

describe('SqliteProjectRepository', () => {
  it('persists project records and returns summaries', () => {
    const database = openProjectDatabase(':memory:');
    const repository = new SqliteProjectRepository(database);

    repository.save(baseProject);

    expect(repository.list()).toEqual([
      expect.objectContaining({
        id: 'project-test',
        title: 'Test Project',
        status: 'draft',
        seed: '1234',
        language: 'EN-US'
      })
    ]);
    expect(repository.get('project-test')).toMatchObject(baseProject);
  });

  it('stores versioned scripts, characters, scenes, chat messages, and prompt runs', () => {
    const database = openProjectDatabase(':memory:');
    const repository = new SqliteProjectRepository(database);

    repository.save({
      ...baseProject,
      scripts: [
        {
          id: 'script-1',
          projectId: 'project-test',
          title: 'Draft 1',
          body: 'Scene one. Scene two.',
          version: 1,
          createdAt: '2026-01-01T00:01:00.000Z'
        }
      ],
      characters: [
        {
          id: 'character-1',
          projectId: 'project-test',
          name: 'Ava',
          visualTraits: ['silver jacket'],
          behavioralTraits: ['curious'],
          createdAt: '2026-01-01T00:02:00.000Z',
          updatedAt: '2026-01-01T00:02:00.000Z'
        }
      ],
      scenes: [
        {
          id: 'scene-1',
          projectId: 'project-test',
          scriptVersionId: 'script-1',
          title: 'Opening',
          summary: 'Ava finds a signal.',
          order: 0,
          durationSeconds: 3,
          status: 'pending',
          approved: false,
          createdAt: '2026-01-01T00:03:00.000Z',
          updatedAt: '2026-01-01T00:03:00.000Z'
        }
      ],
      chatMessages: [
        {
          id: 'message-1',
          projectId: 'project-test',
          threadId: 'thread-project-test',
          role: 'user',
          content: 'Make it more cinematic.',
          intent: 'script',
          createdAt: '2026-01-01T00:04:00.000Z'
        }
      ],
      promptRuns: [
        {
          id: 'prompt-run-1',
          projectId: 'project-test',
          messageId: 'message-1',
          operation: 'revise_script',
          inputArtifactIds: ['script-1'],
          outputArtifactIds: ['script-2'],
          status: 'succeeded',
          createdAt: '2026-01-01T00:04:00.000Z',
          completedAt: '2026-01-01T00:04:05.000Z'
        }
      ]
    });

    const project = repository.get('project-test');

    expect(project?.scripts).toHaveLength(1);
    expect(project?.characters[0]?.visualTraits).toEqual(['silver jacket']);
    expect(project?.scenes[0]?.scriptVersionId).toBe('script-1');
    expect(project?.chatMessages[0]?.content).toContain('cinematic');
    expect(project?.promptRuns[0]?.outputArtifactIds).toEqual(['script-2']);
  });
});
