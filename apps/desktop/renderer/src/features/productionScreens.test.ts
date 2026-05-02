import { describe, expect, it } from 'vitest';
import { getQueueSummarySeverity } from './queue-manager/QueueManager';
import { filterProjects } from './project-library/ProjectLibrary';
import { filterRendersForGallery } from './render-gallery/RenderGallery';
import { getExportActionLabel } from './share-console/SharePublishConsole';
import { WorkspaceView } from './workspace/WorkspaceView';
import { createInitialStudioState, getStudioMetrics, getStudioWorkflowSteps } from '../lib/studioState';

describe('production screen helpers', () => {
  it('exposes an offline deterministic demo model action in the first-run workspace', () => {
    const state = createInitialStudioState();
    const view = WorkspaceView({
      canGenerate: state.canGenerate,
      finalRenderAvailable: false,
      metrics: getStudioMetrics(state),
      modelSettings: state.modelSettings,
      models: state.models,
      scenes: state.scenes,
      selectedModelId: state.selectedModelId,
      selectedSceneId: state.selectedSceneId,
      workflowSteps: getStudioWorkflowSteps(state),
      onApproveScene: () => undefined,
      onFinalRender: () => undefined,
      onGenerateScene: () => undefined,
      onInstallDemoModel: () => undefined,
      onOpenHistory: () => undefined,
      onOpenModels: () => undefined,
      onPrimaryAction: () => undefined,
      onSelectScene: () => undefined
    });

    expect(JSON.stringify(view)).toContain('Use Demo Model');
  });

  it('highlights queue errors before normal queue health', () => {
    expect(getQueueSummarySeverity({ total: 4, rendering: 1, failed: 1, queued: 1, completed: 1 })).toBe('error');
    expect(getQueueSummarySeverity({ total: 4, rendering: 1, failed: 0, queued: 1, completed: 2 })).toBe('info');
    expect(getQueueSummarySeverity({ total: 4, rendering: 0, failed: 0, queued: 0, completed: 4 })).toBe('success');
  });

  it('uses direct export copy only after a final render exists', () => {
    expect(getExportActionLabel(false)).toBe('Generate Final Render First');
    expect(getExportActionLabel(true)).toBe('Begin Export');
  });

  it('filters projects using the visible library chips', () => {
    const projects = [
      { id: 'draft', title: 'Draft', description: 'Draft project', status: 'draft' as const, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', updatedLabel: 'Now', seed: '1', durationLabel: '0:01', language: 'EN', formatLabel: 'Draft' },
      { id: 'done', title: 'Done', description: 'Completed project', status: 'completed' as const, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z', updatedLabel: 'Yesterday', seed: '2', durationLabel: '0:02', language: 'EN', formatLabel: 'HD' }
    ];

    expect(filterProjects(projects, 'recent')).toHaveLength(2);
    expect(filterProjects(projects, 'completed').map((project) => project.id)).toEqual(['done']);
    expect(filterProjects(projects, 'drafts').map((project) => project.id)).toEqual(['draft']);
  });

  it('filters gallery renders by resolution and language chips', () => {
    const renders = [
      { id: '4k-en', title: '4K English', status: 'completed' as const, durationLabel: '0:10', resolutionLabel: '4K Ultra', languageLabel: 'EN-US' },
      { id: 'hd-jp', title: 'HD Japanese', status: 'completed' as const, durationLabel: '0:12', resolutionLabel: '1080p Max', languageLabel: 'JP' }
    ];

    expect(filterRendersForGallery(renders, 'All')).toHaveLength(2);
    expect(filterRendersForGallery(renders, '4K').map((render) => render.id)).toEqual(['4k-en']);
    expect(filterRendersForGallery(renders, '1080p').map((render) => render.id)).toEqual(['hd-jp']);
    expect(filterRendersForGallery(renders, 'Japanese').map((render) => render.id)).toEqual(['hd-jp']);
  });
});
