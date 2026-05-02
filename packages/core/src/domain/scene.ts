export type SceneStatus = 'pending' | 'generating' | 'generated' | 'failed';
export type Scene = {
  id: string;
  projectId: string;
  scriptVersionId?: string;
  title: string;
  summary: string;
  order: number;
  durationSeconds: number;
  status: SceneStatus;
  approved: boolean;
  promptRunId?: string;
  createdAt: string;
  updatedAt: string;
};
export type Shot = { id: string; sceneId: string; order: number; camera: string; motion: string; durationSeconds: number };
