import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ScriptCreationComposer, createScriptGenerationRequest } from './ScriptCreationComposer';

const baseConfig = {
  category: 'short-film',
  genre: 'thriller',
  tone: 'suspenseful',
  audience: 'young-adults',
  durationSeconds: 60,
  sceneCount: 5,
  structure: 'three-act',
  language: 'EN-US',
  stylePreset: 'neon noir',
  format: 'vertical-social',
  constraints: ''
} as const;

describe('ScriptCreationComposer', () => {
  it('renders category and genre controls without exposing the assembled prompt', () => {
    const html = renderToStaticMarkup(createElement(ScriptCreationComposer, {
      initialConfig: baseConfig,
      latestScriptExists: false,
      loading: false,
      modelSelected: true,
      projectId: 'project-1',
      projectTitle: 'Signal City',
      onGenerateScript: () => undefined
    }));

    expect(html).toContain('Category');
    expect(html).toContain('Genre');
    expect(html).toContain('Story Writer');
    expect(html).toContain('Generate Story Video');
    expect(html).not.toContain('Generated prompt');
    expect(html).not.toContain('scriptWriterSystemPrompt');
  });

  it('creates a story generation request with prompt objective and structured config', () => {
    expect(createScriptGenerationRequest({
      config: baseConfig,
      modelId: 'qwen2-5-7b',
      objective: 'A detective follows a signal.',
      projectId: 'project-1'
    })).toMatchObject({
      projectId: 'project-1',
      prompt: 'A detective follows a signal.',
      modelId: 'qwen2-5-7b',
      config: baseConfig
    });
  });
});
