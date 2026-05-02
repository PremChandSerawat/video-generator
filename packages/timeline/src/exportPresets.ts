export type ExportPreset = { id: string; name: string; resolution: string; frameRate: number; codec: 'h264' | 'h265' | 'prores'; audioCodec: 'aac' | 'pcm' };
export const defaultExportPreset: ExportPreset = { id: 'web-1080p-h264', name: 'Web 1080p H.264', resolution: '1920x1080', frameRate: 24, codec: 'h264', audioCodec: 'aac' };
