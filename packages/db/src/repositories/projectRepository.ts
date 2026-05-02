import type { Character } from '../../../core/src/domain/character';
import type { Project, ProjectSettings, ProjectStatus, ProjectSummary } from '../../../core/src/domain/project';
import type { Scene, SceneStatus } from '../../../core/src/domain/scene';
import type { ScriptVersion } from '../../../core/src/domain/script';
import type { ProjectDatabase } from '../database';

export type ProjectRecord = Project;

export interface ProjectRepository {
  delete(projectId: string): void;
  get(projectId: string): Project | undefined;
  list(): ProjectSummary[];
  save(project: Project): Project;
}

type ProjectRow = {
  id: string;
  title: string;
  description: string;
  status: ProjectStatus;
  settings_json: string;
  final_video_json: string | null;
  created_at: string;
  updated_at: string;
};

type ScriptRow = {
  id: string;
  project_id: string;
  title: string;
  body: string;
  parent_version_id: string | null;
  version: number;
  prompt_run_id: string | null;
  created_at: string;
};

type CharacterRow = {
  id: string;
  project_id: string;
  name: string;
  visual_traits_json: string;
  behavioral_traits_json: string;
  reference_asset_ids_json: string;
  prompt_run_id: string | null;
  created_at: string;
  updated_at: string;
};

type SceneRow = {
  id: string;
  project_id: string;
  script_version_id: string | null;
  title: string;
  summary: string;
  scene_order: number;
  duration_seconds: number;
  status: SceneStatus;
  approved: 0 | 1;
  prompt_run_id: string | null;
  created_at: string;
  updated_at: string;
};

type ChatMessageRow = {
  id: string;
  project_id: string;
  thread_id: string;
  role: Project['chatMessages'][number]['role'];
  content: string;
  intent: Project['chatMessages'][number]['intent'] | null;
  created_at: string;
};

type PromptRunRow = {
  id: string;
  project_id: string;
  message_id: string;
  operation: Project['promptRuns'][number]['operation'];
  input_artifact_ids_json: string;
  output_artifact_ids_json: string;
  status: Project['promptRuns'][number]['status'];
  model_id: string | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
};

export class SqliteProjectRepository implements ProjectRepository {
  constructor(private readonly db: ProjectDatabase) {}

  save(project: Project): Project {
    const saveProject = this.db.transaction((nextProject: Project) => {
      this.db.prepare(`
        INSERT INTO projects (id, title, description, status, settings_json, final_video_json, created_at, updated_at)
        VALUES (@id, @title, @description, @status, @settingsJson, @finalVideoJson, @createdAt, @updatedAt)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          description = excluded.description,
          status = excluded.status,
          settings_json = excluded.settings_json,
          final_video_json = excluded.final_video_json,
          updated_at = excluded.updated_at
      `).run({
        id: nextProject.id,
        title: nextProject.title,
        description: nextProject.description,
        status: nextProject.status,
        settingsJson: JSON.stringify(nextProject.settings),
        finalVideoJson: nextProject.finalVideo ? JSON.stringify(nextProject.finalVideo) : null,
        createdAt: nextProject.createdAt,
        updatedAt: nextProject.updatedAt
      });

      this.replaceChildren(nextProject);
    });

    saveProject(project);
    return project;
  }

  list(): ProjectSummary[] {
    const rows = this.db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all() as ProjectRow[];
    return rows.map((row) => this.toSummary(row, this.getScenes(row.id)));
  }

  get(projectId: string): Project | undefined {
    const row = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as ProjectRow | undefined;
    if (!row) {
      return undefined;
    }

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      settings: parseJson<ProjectSettings>(row.settings_json),
      scripts: this.getScripts(projectId),
      characters: this.getCharacters(projectId),
      scenes: this.getScenes(projectId),
      chatMessages: this.getChatMessages(projectId),
      promptRuns: this.getPromptRuns(projectId),
      finalVideo: row.final_video_json ? parseJson<Project['finalVideo']>(row.final_video_json) : undefined
    };
  }

  delete(projectId: string): void {
    this.db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
  }

  private replaceChildren(project: Project): void {
    for (const table of ['script_versions', 'characters', 'scenes', 'chat_messages', 'prompt_runs']) {
      this.db.prepare(`DELETE FROM ${table} WHERE project_id = ?`).run(project.id);
    }

    const insertScript = this.db.prepare(`
      INSERT INTO script_versions (id, project_id, title, body, parent_version_id, version, prompt_run_id, created_at)
      VALUES (@id, @projectId, @title, @body, @parentVersionId, @version, @promptRunId, @createdAt)
    `);
    for (const script of project.scripts) {
      insertScript.run({
        ...script,
        parentVersionId: script.parentVersionId ?? null,
        promptRunId: script.promptRunId ?? null
      });
    }

    const insertCharacter = this.db.prepare(`
      INSERT INTO characters (id, project_id, name, visual_traits_json, behavioral_traits_json, reference_asset_ids_json, prompt_run_id, created_at, updated_at)
      VALUES (@id, @projectId, @name, @visualTraitsJson, @behavioralTraitsJson, @referenceAssetIdsJson, @promptRunId, @createdAt, @updatedAt)
    `);
    for (const character of project.characters) {
      insertCharacter.run({
        id: character.id,
        projectId: character.projectId,
        name: character.name,
        visualTraitsJson: JSON.stringify(character.visualTraits),
        behavioralTraitsJson: JSON.stringify(character.behavioralTraits),
        referenceAssetIdsJson: JSON.stringify(character.referenceAssetIds ?? []),
        promptRunId: character.promptRunId ?? null,
        createdAt: character.createdAt ?? project.updatedAt,
        updatedAt: character.updatedAt ?? project.updatedAt
      });
    }

    const insertScene = this.db.prepare(`
      INSERT INTO scenes (id, project_id, script_version_id, title, summary, scene_order, duration_seconds, status, approved, prompt_run_id, created_at, updated_at)
      VALUES (@id, @projectId, @scriptVersionId, @title, @summary, @order, @durationSeconds, @status, @approved, @promptRunId, @createdAt, @updatedAt)
    `);
    for (const scene of project.scenes) {
      insertScene.run({
        ...scene,
        scriptVersionId: scene.scriptVersionId ?? null,
        status: scene.status ?? 'pending',
        approved: scene.approved ? 1 : 0,
        promptRunId: scene.promptRunId ?? null
      });
    }

    const insertMessage = this.db.prepare(`
      INSERT INTO chat_messages (id, project_id, thread_id, role, content, intent, created_at)
      VALUES (@id, @projectId, @threadId, @role, @content, @intent, @createdAt)
    `);
    for (const message of project.chatMessages) {
      insertMessage.run({ ...message, intent: message.intent ?? null });
    }

    const insertPromptRun = this.db.prepare(`
      INSERT INTO prompt_runs (id, project_id, message_id, operation, input_artifact_ids_json, output_artifact_ids_json, status, model_id, error, created_at, completed_at)
      VALUES (@id, @projectId, @messageId, @operation, @inputArtifactIdsJson, @outputArtifactIdsJson, @status, @modelId, @error, @createdAt, @completedAt)
    `);
    for (const promptRun of project.promptRuns) {
      insertPromptRun.run({
        id: promptRun.id,
        projectId: promptRun.projectId,
        messageId: promptRun.messageId,
        operation: promptRun.operation,
        inputArtifactIdsJson: JSON.stringify(promptRun.inputArtifactIds),
        outputArtifactIdsJson: JSON.stringify(promptRun.outputArtifactIds),
        status: promptRun.status,
        modelId: promptRun.modelId ?? null,
        error: promptRun.error ?? null,
        createdAt: promptRun.createdAt,
        completedAt: promptRun.completedAt ?? null
      });
    }
  }

  private toSummary(row: ProjectRow, scenes: Scene[]): ProjectSummary {
    const settings = parseJson<ProjectSettings>(row.settings_json);
    const totalDuration = scenes.reduce((total, scene) => total + scene.durationSeconds, 0);
    const completedScenes = scenes.filter((scene) => scene.status === 'generated' || scene.approved).length;
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      updatedLabel: formatUpdatedLabel(row.updated_at),
      seed: String(settings.seed),
      durationLabel: formatDuration(totalDuration),
      language: settings.language,
      formatLabel: `${settings.aspectRatio} ${settings.resolution}`,
      progress: scenes.length > 0 ? Math.round((completedScenes / scenes.length) * 100) : undefined
    };
  }

  private getScripts(projectId: string): ScriptVersion[] {
    const rows = this.db.prepare('SELECT * FROM script_versions WHERE project_id = ? ORDER BY version ASC').all(projectId) as ScriptRow[];
    return rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      title: row.title,
      body: row.body,
      parentVersionId: row.parent_version_id ?? undefined,
      version: row.version,
      promptRunId: row.prompt_run_id ?? undefined,
      createdAt: row.created_at
    }));
  }

  private getCharacters(projectId: string): Character[] {
    const rows = this.db.prepare('SELECT * FROM characters WHERE project_id = ? ORDER BY created_at ASC').all(projectId) as CharacterRow[];
    return rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      visualTraits: parseJson<string[]>(row.visual_traits_json),
      behavioralTraits: parseJson<string[]>(row.behavioral_traits_json),
      referenceAssetIds: parseJson<string[]>(row.reference_asset_ids_json),
      promptRunId: row.prompt_run_id ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  }

  private getScenes(projectId: string): Scene[] {
    const rows = this.db.prepare('SELECT * FROM scenes WHERE project_id = ? ORDER BY scene_order ASC').all(projectId) as SceneRow[];
    return rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      scriptVersionId: row.script_version_id ?? undefined,
      title: row.title,
      summary: row.summary,
      order: row.scene_order,
      durationSeconds: row.duration_seconds,
      status: row.status,
      approved: row.approved === 1,
      promptRunId: row.prompt_run_id ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  }

  private getChatMessages(projectId: string): Project['chatMessages'] {
    const rows = this.db.prepare('SELECT * FROM chat_messages WHERE project_id = ? ORDER BY created_at ASC').all(projectId) as ChatMessageRow[];
    return rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      threadId: row.thread_id,
      role: row.role,
      content: row.content,
      intent: row.intent ?? undefined,
      createdAt: row.created_at
    }));
  }

  private getPromptRuns(projectId: string): Project['promptRuns'] {
    const rows = this.db.prepare('SELECT * FROM prompt_runs WHERE project_id = ? ORDER BY created_at ASC').all(projectId) as PromptRunRow[];
    return rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      messageId: row.message_id,
      operation: row.operation,
      inputArtifactIds: parseJson<string[]>(row.input_artifact_ids_json),
      outputArtifactIds: parseJson<string[]>(row.output_artifact_ids_json),
      status: row.status,
      modelId: row.model_id ?? undefined,
      error: row.error ?? undefined,
      createdAt: row.created_at,
      completedAt: row.completed_at ?? undefined
    }));
  }
}

export class InMemoryProjectRepository implements ProjectRepository {
  private readonly projects = new Map<string, Project>();

  save(project: Project): Project {
    this.projects.set(project.id, project);
    return project;
  }

  list(): ProjectSummary[] {
    return [...this.projects.values()]
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .map((project) => ({
        id: project.id,
        title: project.title,
        description: project.description,
        status: project.status,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        updatedLabel: formatUpdatedLabel(project.updatedAt),
        seed: String(project.settings.seed),
        durationLabel: formatDuration(project.scenes.reduce((total, scene) => total + scene.durationSeconds, 0)),
        language: project.settings.language,
        formatLabel: `${project.settings.aspectRatio} ${project.settings.resolution}`,
        progress: project.scenes.length > 0
          ? Math.round((project.scenes.filter((scene) => scene.status === 'generated' || scene.approved).length / project.scenes.length) * 100)
          : undefined
      }));
  }

  get(projectId: string): Project | undefined {
    return this.projects.get(projectId);
  }

  delete(projectId: string): void {
    this.projects.delete(projectId);
  }
}

function parseJson<T>(value: string): T {
  return JSON.parse(value) as T;
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round(totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function formatUpdatedLabel(updatedAt: string): string {
  const timestamp = Date.parse(updatedAt);
  if (Number.isNaN(timestamp)) {
    return 'Updated recently';
  }
  const deltaSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (deltaSeconds < 60) {
    return 'Updated just now';
  }
  if (deltaSeconds < 3600) {
    return `Updated ${Math.floor(deltaSeconds / 60)} minutes ago`;
  }
  if (deltaSeconds < 86400) {
    return `Updated ${Math.floor(deltaSeconds / 3600)} hours ago`;
  }
  return `Updated ${Math.floor(deltaSeconds / 86400)} days ago`;
}
