import { nanoid } from 'nanoid';
import type { Character } from '../../core/src/domain/character';
import type { ChatMessage, Project, ProjectSettings, PromptOperation, PromptTarget } from '../../core/src/domain/project';
import type { Scene } from '../../core/src/domain/scene';
import type { ScriptVersion } from '../../core/src/domain/script';
import type { ProjectRepository } from '../../db/src/repositories/projectRepository';
import type {
  BreakProjectIntoScenesInput,
  CreateProjectInput,
  GenerateProjectCharactersInput,
  GenerateProjectScriptInput,
  ProjectDetail,
  ProjectSummary,
  ScriptGenerationConfig,
  SendProjectPromptInput,
  UpdateProjectInput
} from '../../protocol/src/ipcContracts';
import { buildStoryGenerationPrompt } from '../../protocol/src/scriptPromptBuilder';

const defaultSettings: ProjectSettings = {
  language: 'EN-US',
  aspectRatio: '16:9',
  resolution: '1024x576',
  seed: 1234,
  stylePreset: 'cinematic'
};

export type ProjectTextGenerationRequest = {
  config?: ScriptGenerationConfig;
  context: string;
  modelId?: string;
  project: Project;
  prompt: string;
  target: PromptTarget;
};

export type ProjectTextGenerationResult = {
  artifactId?: string;
  modelId: string;
  text: string;
};

export type ProjectTextGenerationDependencies = {
  generateText?: (request: ProjectTextGenerationRequest) => Promise<ProjectTextGenerationResult>;
};

export class ProjectService {
  constructor(
    private readonly repository: ProjectRepository,
    private readonly textDependencies: ProjectTextGenerationDependencies = {}
  ) {}

  list(): ProjectSummary[] {
    return this.repository.list();
  }

  get(projectId: string): ProjectDetail | undefined {
    return this.repository.get(projectId);
  }

  create(input: CreateProjectInput): ProjectDetail {
    const now = new Date().toISOString();
    const project: Project = {
      id: `project-${nanoid(10)}`,
      title: input.title,
      description: input.description,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
      settings: { ...defaultSettings, ...input.settings },
      scripts: [],
      characters: [],
      scenes: [],
      chatMessages: [],
      promptRuns: []
    };
    return this.repository.save(project);
  }

  update(input: UpdateProjectInput): ProjectDetail {
    const project = this.requireProject(input.projectId);
    const nextProject: Project = {
      ...project,
      title: input.title ?? project.title,
      description: input.description ?? project.description,
      status: input.status ?? project.status,
      settings: input.settings ? { ...project.settings, ...input.settings } : project.settings,
      updatedAt: new Date().toISOString()
    };
    return this.repository.save(nextProject);
  }

  delete(projectId: string): void {
    this.repository.delete(projectId);
  }

  async generateScript(input: GenerateProjectScriptInput): Promise<ProjectDetail> {
    await this.applyPrompt(input.projectId, input.prompt, 'script', input.modelId, input.config);
    return this.applyPrompt(input.projectId, 'Break the generated story into production-ready scenes.', 'scenes', input.modelId, input.config);
  }

  async generateCharacters(input: GenerateProjectCharactersInput): Promise<ProjectDetail> {
    return this.applyPrompt(input.projectId, input.prompt ?? 'Create characters for this project.', 'characters', input.modelId);
  }

  async breakIntoScenes(input: BreakProjectIntoScenesInput): Promise<ProjectDetail> {
    return this.applyPrompt(input.projectId, input.prompt ?? 'Break the script into production-ready scenes.', 'scenes', input.modelId);
  }

  async sendPrompt(input: SendProjectPromptInput): Promise<ProjectDetail> {
    return this.applyPrompt(input.projectId, input.prompt, input.target, input.modelId);
  }

  private async applyPrompt(projectId: string, prompt: string, target: PromptTarget, modelId?: string, config?: ScriptGenerationConfig): Promise<ProjectDetail> {
    const project = this.requireProject(projectId);
    const now = new Date().toISOString();
    const messageId = `message-${nanoid(10)}`;
    const promptRunId = `prompt-run-${nanoid(10)}`;
    const userMessage: ChatMessage = {
      id: messageId,
      projectId,
      threadId: `thread-${projectId}`,
      role: 'user',
      content: prompt,
      intent: target,
      createdAt: now
    };
    const operation = getOperation(target, project);
    const inputArtifactIds = getInputArtifactIds(target, project);
    const modelPrompt = target === 'script' && config
      ? buildStoryGenerationPrompt({
          config,
          objective: prompt,
          previousScript: project.scripts.at(-1)?.body,
          projectDescription: project.description,
          projectTitle: project.title
        })
      : prompt;
    const textResult = target === 'video'
      ? undefined
      : await this.generateText({ config, context: buildProjectContext(project, config), modelId, project, prompt: modelPrompt, target });
    const result = this.createArtifacts(project, prompt, target, promptRunId, now, textResult?.text);
    const assistantMessage: ChatMessage = {
      id: `message-${nanoid(10)}`,
      projectId,
      threadId: `thread-${projectId}`,
      role: 'assistant',
      content: result.response,
      intent: target,
      createdAt: now
    };
    const nextProject: Project = {
      ...project,
      status: result.status ?? project.status,
      updatedAt: now,
      settings: config ? { ...project.settings, scriptConfig: config } : project.settings,
      scripts: result.scripts ?? project.scripts,
      characters: result.characters ?? project.characters,
      scenes: result.scenes ?? project.scenes,
      finalVideo: result.finalVideo ?? project.finalVideo,
      chatMessages: [...project.chatMessages, userMessage, assistantMessage],
      promptRuns: [
        ...project.promptRuns,
        {
          id: promptRunId,
          projectId,
          messageId,
          operation,
          inputArtifactIds,
          outputArtifactIds: [...result.outputArtifactIds, ...(textResult?.artifactId ? [textResult.artifactId] : [])],
          status: 'succeeded',
          modelId: textResult?.modelId,
          createdAt: now,
          completedAt: now
        }
      ]
    };
    return this.repository.save(nextProject);
  }

  private async generateText(request: ProjectTextGenerationRequest): Promise<ProjectTextGenerationResult> {
    if (this.textDependencies.generateText) {
      return this.textDependencies.generateText(request);
    }
    return {
      modelId: request.modelId ?? request.project.settings.textModelId ?? 'deterministic-script-assistant',
      text: buildDeterministicTextResponse(request)
    };
  }

  private createArtifacts(project: Project, prompt: string, target: PromptTarget, promptRunId: string, now: string, generatedText?: string): {
    characters?: Character[];
    finalVideo?: Project['finalVideo'];
    outputArtifactIds: string[];
    response: string;
    scenes?: Scene[];
    scripts?: ScriptVersion[];
    status?: Project['status'];
  } {
    switch (target) {
      case 'script': {
        const latest = project.scripts.at(-1);
        const scriptBody = generatedText ?? buildScriptBody(project, prompt, latest);
        const script: ScriptVersion = {
          id: `script-${nanoid(10)}`,
          projectId: project.id,
          title: `${project.title} v${project.scripts.length + 1}`,
          body: scriptBody,
          parentVersionId: latest?.id,
          version: project.scripts.length + 1,
          promptRunId,
          createdAt: now
        };
        return {
          scripts: [...project.scripts, script],
          outputArtifactIds: [script.id],
          response: generatedText ?? (latest ? `Created script revision ${script.version} from the selected text model.` : 'Generated the first script draft from the selected text model.')
        };
      }
      case 'characters': {
        const characters = buildCharacters(project, generatedText ?? prompt, promptRunId, now);
        return {
          characters: [...project.characters, ...characters],
          outputArtifactIds: characters.map((character) => character.id),
          response: generatedText ?? `Generated ${characters.length} character profiles tied to the current project context.`
        };
      }
      case 'scenes': {
        const scenes = buildScenes(project, promptRunId, now, generatedText);
        return {
          scenes: [...project.scenes, ...scenes],
          outputArtifactIds: scenes.map((scene) => scene.id),
          response: generatedText ?? `Broke the current story into ${scenes.length} scenes ready for generation.`
        };
      }
      case 'video': {
        if (project.scenes.length === 0) {
          throw new Error('Create scenes before preparing the final video.');
        }
        const durationSeconds = Math.max(1, project.scenes.reduce((total, scene) => total + scene.durationSeconds, 0));
        const finalVideo = {
          id: `video-${nanoid(10)}`,
          projectId: project.id,
          url: `local://projects/${project.id}/final-preview.webm`,
          mimeType: 'video/webm',
          durationSeconds,
          createdAt: now
        };
        return {
          finalVideo,
          outputArtifactIds: [finalVideo.id],
          response: 'Prepared a final video render record from the current scene timeline.',
          status: 'completed'
        };
      }
      case 'general':
        return {
          outputArtifactIds: [],
          response: generatedText ?? buildDeterministicTextResponse({ context: buildProjectContext(project), project, prompt, target })
        };
      default: {
        const exhaustiveTarget: never = target;
        return exhaustiveTarget;
      }
    }
  }

  private requireProject(projectId: string): Project {
    const project = this.repository.get(projectId);
    if (!project) {
      throw new Error(`Project not found: ${projectId}`);
    }
    return project;
  }
}

function getOperation(target: PromptTarget, project: Project): PromptOperation {
  switch (target) {
    case 'script':
      return project.scripts.length > 0 ? 'revise_script' : 'generate_script';
    case 'characters':
      return 'generate_characters';
    case 'scenes':
      return 'break_into_scenes';
    case 'video':
      return 'render_video';
    case 'general':
      return 'general_note';
    default: {
      const exhaustiveTarget: never = target;
      return exhaustiveTarget;
    }
  }
}

function getInputArtifactIds(target: PromptTarget, project: Project): string[] {
  switch (target) {
    case 'script':
      return project.scripts.at(-1)?.id ? [project.scripts.at(-1)?.id ?? ''] : [];
    case 'characters':
      return project.scripts.at(-1)?.id ? [project.scripts.at(-1)?.id ?? ''] : [];
    case 'scenes':
      return project.scripts.at(-1)?.id ? [project.scripts.at(-1)?.id ?? ''] : [];
    case 'video':
      return project.scenes.map((scene) => scene.id);
    case 'general':
      return [];
    default: {
      const exhaustiveTarget: never = target;
      return exhaustiveTarget;
    }
  }
}

function buildScriptBody(project: Project, prompt: string, previous?: ScriptVersion): string {
  if (previous) {
    return `${previous.body}\n\nRevision note: ${prompt}\n\nFinal beat: The story resolves with a clear visual payoff in ${project.settings.stylePreset} style.`;
  }
  return [
    `${project.title}`,
    '',
    `Logline: ${prompt}`,
    '',
    `Scene 1: Establish the world in ${project.settings.stylePreset} style.`,
    `Scene 2: Raise the conflict with a visual turn inspired by "${prompt}".`,
    'Scene 3: Resolve the moment with a strong final image for video generation.'
  ].join('\n');
}

function buildCharacters(project: Project, prompt: string, promptRunId: string, now: string): Character[] {
  const scriptText = prompt || (project.scripts.at(-1)?.body ?? '');
  const titleWords = project.title.split(/\s+/).filter(Boolean);
  const names = [titleWords[0] ?? 'Ava', titleWords[1] ?? 'Milo', 'Nova'];
  return names.map((name, index) => ({
    id: `character-${nanoid(10)}`,
    projectId: project.id,
    name,
    visualTraits: [`${project.settings.stylePreset} silhouette`, index === 0 ? 'hero key light' : 'supporting contrast color'],
    behavioralTraits: [index === 0 ? 'drives the story' : 'complicates the objective', scriptText.includes('?') ? 'uncertain' : 'decisive'],
    promptRunId,
    referenceAssetIds: [],
    createdAt: now,
    updatedAt: now
  }));
}

function buildScenes(project: Project, promptRunId: string, now: string, generatedText?: string): Scene[] {
  const latestScript = project.scripts.at(-1);
  const source = generatedText ?? latestScript?.body ?? (project.description || project.title);
  const orderOffset = project.scenes.length;
  const sentences = source
    .split(/[.\n]+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 12)
    .slice(0, 6);
  const sceneSummaries = sentences.length > 0 ? sentences : [`Introduce ${project.title}`, 'Escalate the visual conflict', 'Resolve the final video beat'];
  return sceneSummaries.map((summary, index) => ({
    id: `scene-${nanoid(10)}`,
    projectId: project.id,
    scriptVersionId: latestScript?.id,
    title: `Scene ${orderOffset + index + 1}`,
    summary,
    order: orderOffset + index,
    durationSeconds: 3,
    status: 'pending',
    approved: false,
    promptRunId,
    createdAt: now,
    updatedAt: now
  }));
}

function buildProjectContext(project: Project, config?: ScriptGenerationConfig): string {
  const latestScript = project.scripts.at(-1);
  const scenes = project.scenes.slice(-6).map((scene) => `${scene.title}: ${scene.summary}`).join('\n');
  const scriptConfig = config ?? project.settings.scriptConfig;
  return [
    `Project: ${project.title}`,
    project.description ? `Description: ${project.description}` : undefined,
    `Style: ${project.settings.stylePreset}`,
    scriptConfig ? [
      'Script configuration:',
      `Category: ${scriptConfig.category}`,
      `Genre: ${scriptConfig.genre}`,
      `Tone: ${scriptConfig.tone}`,
      `Audience: ${scriptConfig.audience}`,
      `Duration seconds: ${scriptConfig.durationSeconds}`,
      `Scene count: ${scriptConfig.sceneCount}`,
      `Structure: ${scriptConfig.structure}`,
      `Language: ${scriptConfig.language}`,
      `Format: ${scriptConfig.format}`,
      scriptConfig.constraints ? `Constraints: ${scriptConfig.constraints}` : undefined
    ].filter(Boolean).join('\n') : undefined,
    latestScript ? `Current script:\n${latestScript.body}` : undefined,
    scenes ? `Current scenes:\n${scenes}` : undefined
  ].filter(Boolean).join('\n\n');
}

function buildDeterministicTextResponse(request: Pick<ProjectTextGenerationRequest, 'context' | 'project' | 'prompt' | 'target'> & { modelId?: string }): string {
  const modelLabel = request.modelId ?? request.project.settings.textModelId ?? 'deterministic-script-assistant';
  if (request.target === 'script') {
    const subject = subjectFromPrompt(request.prompt);
    return [
      `${request.project.title}`,
      '',
      `Generated by ${modelLabel}`,
      `Prompt: ${request.prompt}`,
      '',
      `Scene 1: Open on ${subject} in a concrete location shaped by the prompt.`,
      `Scene 2: Escalate the conflict around ${subject} with a memorable image from "${request.prompt}".`,
      `Scene 3: Resolve the sequence by showing ${subject} making a clear choice that can drive video generation.`
    ].join('\n');
  }
  if (request.target === 'characters') {
    return `Generated by ${modelLabel}: Create a focused cast with a driven lead, a contrasting guide, and a rival whose visual language matches ${request.project.settings.stylePreset}.`;
  }
  if (request.target === 'scenes') {
    return [
      `Generated by ${modelLabel}: Establish ${request.project.title} with a cinematic opener.`,
      'Build tension through a mid-sequence discovery.',
      'Close with a visual payoff that can be rendered as a final clip.'
    ].join('\n');
  }
  return `Generated by ${modelLabel}: ${request.prompt}\n\nRecommendation: ${request.project.title} should keep the next iteration focused on one clear script change, one visual motif, and one measurable render outcome.`;
}

function subjectFromPrompt(prompt: string): string {
  const words = prompt.split(/\s+/).map((word) => word.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '')).filter((word) => word.length > 2);
  return words.length > 0 ? words.slice(0, 4).join(' ') : 'the protagonist';
}

