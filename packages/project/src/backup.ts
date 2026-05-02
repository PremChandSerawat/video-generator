export type BackupPlan = { projectId: string; includeAssets: boolean; destination: string };
export function createBackupPlan(projectId: string, destination: string): BackupPlan { return { projectId, includeAssets: true, destination }; }
