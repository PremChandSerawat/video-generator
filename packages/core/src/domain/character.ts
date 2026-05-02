export type Character = {
  id: string;
  projectId: string;
  name: string;
  visualTraits: string[];
  behavioralTraits: string[];
  promptRunId?: string;
  referenceAssetIds?: string[];
  createdAt: string;
  updatedAt: string;
};
