export type Transition = { id: string; fromClipId: string; toClipId: string; type: 'cut' | 'crossfade' | 'fade'; durationSeconds: number };
