import type { Timeline } from './timeline';
import type { ExportPreset } from './exportPresets';
export type RenderGraph = { timelineId: string; nodes: Array<{ id: string; kind: 'clip' | 'transition' | 'mix' | 'encode'; dependsOn: string[] }>; preset: ExportPreset };
export function buildRenderGraph(timeline: Timeline, preset: ExportPreset): RenderGraph { const clipNodes = timeline.tracks.flatMap((track) => track.clips.map((clip) => ({ id: clip.id, kind: 'clip' as const, dependsOn: [] }))); return { timelineId: timeline.id, nodes: [...clipNodes, { id: `encode-${timeline.id}`, kind: 'encode', dependsOn: clipNodes.map((node) => node.id) }], preset }; }
