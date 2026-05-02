export const sqliteSchema = { projects: 'projects', scriptVersions: 'script_versions', scenes: 'scenes', shots: 'shots', characters: 'characters', characterAssets: 'character_assets', chatMessages: 'chat_messages', promptRuns: 'prompt_runs', timelines: 'timelines', tracks: 'tracks', clips: 'clips', transitions: 'transitions', assets: 'assets', promptPlans: 'prompt_plans', jobs: 'jobs', jobSteps: 'job_steps', jobAttempts: 'job_attempts', modelInstallations: 'model_installations', pluginInstallations: 'plugin_installations', providerCredentials: 'provider_credentials', settings: 'settings', renderPresets: 'render_presets' } as const;
export const createSchemaSql = `
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL,
  settings_json TEXT NOT NULL,
  final_video_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS script_versions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  parent_version_id TEXT,
  version INTEGER NOT NULL,
  prompt_run_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  visual_traits_json TEXT NOT NULL,
  behavioral_traits_json TEXT NOT NULL,
  reference_asset_ids_json TEXT NOT NULL,
  prompt_run_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS scenes (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  script_version_id TEXT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  scene_order INTEGER NOT NULL,
  duration_seconds REAL NOT NULL,
  status TEXT NOT NULL,
  approved INTEGER NOT NULL,
  prompt_run_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  intent TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS prompt_runs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  input_artifact_ids_json TEXT NOT NULL,
  output_artifact_ids_json TEXT NOT NULL,
  status TEXT NOT NULL,
  model_id TEXT,
  error TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS assets (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, kind TEXT NOT NULL, path TEXT NOT NULL, sha256 TEXT NOT NULL, metadata_json TEXT NOT NULL, provenance_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, kind TEXT NOT NULL, status TEXT NOT NULL, attempts INTEGER NOT NULL, lease_owner TEXT, heartbeat_at TEXT);
`;
