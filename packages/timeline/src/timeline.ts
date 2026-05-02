export type TrackKind = 'video' | 'audio' | 'subtitle' | 'overlay';
export type TimelineClip = { id: string; trackId: string; sourceAssetId: string; sourceSceneIds: string[]; startSeconds: number; durationSeconds: number; trimStartSeconds?: number; trimEndSeconds?: number };
export type TimelineTrack = { id: string; kind: TrackKind; name: string; clips: TimelineClip[] };
export type Timeline = { id: string; projectId: string; resolution: string; frameRate: number; tracks: TimelineTrack[] };
