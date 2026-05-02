import { createRequire } from 'node:module';
import path from 'node:path';
import { createSchemaSql } from './schema';

export type ProjectStatement = {
  all: (...args: unknown[]) => unknown[];
  get: (...args: unknown[]) => unknown;
  run: (...args: unknown[]) => unknown;
};

export type ProjectDatabase = {
  exec: (sql: string) => unknown;
  pragma: (source: string) => unknown;
  prepare: (sql: string) => ProjectStatement;
  transaction: <Args extends unknown[], Result>(fn: (...args: Args) => Result) => (...args: Args) => Result;
};

export function openProjectDatabase(databasePath: string): ProjectDatabase {
  if (databasePath === ':memory:') {
    return createMemoryProjectDatabase();
  }
  // better-sqlite3 is a native module built for Electron in this app, so load it only for real desktop databases.
  const require = createRequire(path.join(process.cwd(), 'package.json'));
  const DatabaseConstructor = require('better-sqlite3') as new (source: string) => ProjectDatabase;
  const db = new DatabaseConstructor(databasePath);
  db.pragma('foreign_keys = ON');
  db.exec(createSchemaSql);
  ensureProjectSchemaColumns(db);
  return db;
}

export function resolveProjectDatabasePath(userDataDir: string): string {
  return path.join(userDataDir, 'video-generator.sqlite');
}

function ensureProjectSchemaColumns(db: ProjectDatabase): void {
  try {
    db.exec('ALTER TABLE prompt_runs ADD COLUMN model_id TEXT');
  } catch {
    // Existing databases already have the column; fresh databases get it from createSchemaSql.
  }
}

type TableName = 'projects' | 'script_versions' | 'characters' | 'scenes' | 'chat_messages' | 'prompt_runs';
type MemoryTables = Record<TableName, unknown[]>;

function createMemoryProjectDatabase(): ProjectDatabase {
  const tables: MemoryTables = {
    projects: [],
    script_versions: [],
    characters: [],
    scenes: [],
    chat_messages: [],
    prompt_runs: []
  };
  return {
    exec: () => undefined,
    pragma: () => undefined,
    transaction: <Args extends unknown[], Result>(fn: (...args: Args) => Result) => (...args: Args) => fn(...args),
    prepare: (sql: string) => createMemoryStatement(tables, sql)
  } as unknown as ProjectDatabase;
}

function createMemoryStatement(tables: MemoryTables, sql: string) {
  const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();
  return {
    all: (projectId?: string) => {
      if (normalized.startsWith('select * from projects order by')) {
        return [...tables.projects].sort((left, right) => getString(right, 'updated_at').localeCompare(getString(left, 'updated_at')));
      }
      const table = getTableFromSelect(normalized);
      return table
        ? tables[table].filter((row) => getString(row, 'project_id') === projectId).sort((left, right) => getSortValue(left, table) - getSortValue(right, table))
        : [];
    },
    get: (projectId: string) => {
      if (normalized.startsWith('select * from projects where id = ?')) {
        return tables.projects.find((row) => getString(row, 'id') === projectId);
      }
      return undefined;
    },
    run: (...args: unknown[]) => {
      if (normalized.startsWith('delete from projects where id = ?')) {
        deleteProject(tables, String(args[0]));
        return;
      }
      const deleteTable = getTableFromDelete(normalized);
      if (deleteTable) {
        tables[deleteTable] = tables[deleteTable].filter((row) => getString(row, 'project_id') !== String(args[0]));
        return;
      }
      const insertTable = getTableFromInsert(normalized);
      if (insertTable) {
        upsertRow(tables, insertTable, args[0]);
      }
    }
  };
}

function getTableFromSelect(sql: string): TableName | undefined {
  for (const table of ['script_versions', 'characters', 'scenes', 'chat_messages', 'prompt_runs'] as const) {
    if (sql.startsWith(`select * from ${table} where project_id = ?`)) {
      return table;
    }
  }
  return undefined;
}

function getTableFromDelete(sql: string): TableName | undefined {
  for (const table of ['script_versions', 'characters', 'scenes', 'chat_messages', 'prompt_runs'] as const) {
    if (sql.startsWith(`delete from ${table} where project_id = ?`)) {
      return table;
    }
  }
  return undefined;
}

function getTableFromInsert(sql: string): TableName | undefined {
  for (const table of ['projects', 'script_versions', 'characters', 'scenes', 'chat_messages', 'prompt_runs'] as const) {
    if (sql.startsWith(`insert into ${table}`)) {
      return table;
    }
  }
  return undefined;
}

function upsertRow(tables: MemoryTables, table: TableName, value: unknown): void {
  const row = toStoredRow(table, value);
  const id = getString(row, 'id');
  tables[table] = [row, ...tables[table].filter((existing) => getString(existing, 'id') !== id)];
}

function toStoredRow(table: TableName, value: unknown): unknown {
  const record = value as Record<string, unknown>;
  if (table === 'projects') {
    return {
      id: record.id,
      title: record.title,
      description: record.description,
      status: record.status,
      settings_json: record.settingsJson,
      final_video_json: record.finalVideoJson,
      created_at: record.createdAt,
      updated_at: record.updatedAt
    };
  }
  if (table === 'script_versions') {
    return {
      id: record.id,
      project_id: record.projectId,
      title: record.title,
      body: record.body,
      parent_version_id: record.parentVersionId,
      version: record.version,
      prompt_run_id: record.promptRunId,
      created_at: record.createdAt
    };
  }
  if (table === 'characters') {
    return {
      id: record.id,
      project_id: record.projectId,
      name: record.name,
      visual_traits_json: record.visualTraitsJson,
      behavioral_traits_json: record.behavioralTraitsJson,
      reference_asset_ids_json: record.referenceAssetIdsJson,
      prompt_run_id: record.promptRunId,
      created_at: record.createdAt,
      updated_at: record.updatedAt
    };
  }
  if (table === 'scenes') {
    return {
      id: record.id,
      project_id: record.projectId,
      script_version_id: record.scriptVersionId,
      title: record.title,
      summary: record.summary,
      scene_order: record.order,
      duration_seconds: record.durationSeconds,
      status: record.status,
      approved: record.approved,
      prompt_run_id: record.promptRunId,
      created_at: record.createdAt,
      updated_at: record.updatedAt
    };
  }
  if (table === 'chat_messages') {
    return {
      id: record.id,
      project_id: record.projectId,
      thread_id: record.threadId,
      role: record.role,
      content: record.content,
      intent: record.intent,
      created_at: record.createdAt
    };
  }
  return {
    id: record.id,
    project_id: record.projectId,
    message_id: record.messageId,
    operation: record.operation,
    input_artifact_ids_json: record.inputArtifactIdsJson,
    output_artifact_ids_json: record.outputArtifactIdsJson,
    status: record.status,
    model_id: record.modelId,
    error: record.error,
    created_at: record.createdAt,
    completed_at: record.completedAt
  };
}

function deleteProject(tables: MemoryTables, projectId: string): void {
  for (const table of Object.keys(tables) as TableName[]) {
    tables[table] = table === 'projects'
      ? tables[table].filter((row) => getString(row, 'id') !== projectId)
      : tables[table].filter((row) => getString(row, 'project_id') !== projectId);
  }
}

function getString(row: unknown, key: string): string {
  return String((row as Record<string, unknown>)[key] ?? '');
}

function getSortValue(row: unknown, table: TableName): number {
  if (table === 'script_versions') {
    return Number((row as Record<string, unknown>).version ?? 0);
  }
  if (table === 'scenes') {
    return Number((row as Record<string, unknown>).scene_order ?? 0);
  }
  return Date.parse(getString(row, 'created_at')) || 0;
}
