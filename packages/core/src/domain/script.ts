export type ScriptVersion = {
  id: string;
  projectId: string;
  title: string;
  body: string;
  parentVersionId?: string;
  version: number;
  promptRunId?: string;
  createdAt: string;
};
