import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { Badge, Button, Card, EmptyState, HelpText, PanelHeader, SegmentedProgress, ShortcutHint, Toolbar } from '../../components/ui';
import type { StudioMetrics, StudioScene } from '../../lib/studioState';

type SceneTimelineProps = {
  canGenerate: boolean;
  metrics: StudioMetrics;
  selectedSceneId: string;
  scenes: StudioScene[];
  onApproveScene: (sceneId: string) => void;
  onGenerateScene: (sceneId: string) => void;
  onGenerateAll: () => void;
  onFinalRender: () => void;
  onSelectNextUnapproved: () => void;
  onSelectScene: (sceneId: string) => void;
};

export function SceneTimeline({
  canGenerate,
  metrics,
  selectedSceneId,
  scenes,
  onApproveScene,
  onGenerateScene,
  onGenerateAll,
  onFinalRender,
  onSelectNextUnapproved,
  onSelectScene
}: SceneTimelineProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playheadSeconds, setPlayheadSeconds] = useState(0);
  const generatedCount = scenes.filter((scene) => scene.status === 'generated').length;
  const pendingCount = scenes.filter((scene) => scene.status === 'pending' || scene.status === 'failed').length;
  const approvedCount = scenes.filter((scene) => scene.approved).length;
  const allApproved = approvedCount === scenes.length;
  const selectedScene = scenes.find((scene) => scene.id === selectedSceneId) ?? scenes[0];
  const reviewRequired = generatedCount > 0 && approvedCount < scenes.length;
  const canApproveSelected = Boolean(selectedScene.clip && !selectedScene.approved);
  const mergeBlockedReason = allApproved ? undefined : 'Approve every generated scene before merging.';
  const timelineSegments = useMemo(
    () =>
      scenes.map((scene) => ({
        id: scene.id,
        label: `${scene.title}: ${scene.approved ? 'approved' : scene.status}`,
        state: scene.approved
          ? ('approved' as const)
          : scene.status === 'generated'
            ? ('review' as const)
            : scene.status === 'generating'
              ? ('generating' as const)
              : scene.status === 'failed'
                ? ('failed' as const)
                : ('pending' as const)
      })),
    [scenes]
  );

  useEffect(() => {
    setPlayheadSeconds(0);
  }, [selectedSceneId]);

  const durationSeconds = selectedScene.clip?.durationSeconds ?? selectedScene.durationSeconds;
  const timecode = `${formatTime(playheadSeconds)} / ${formatTime(durationSeconds)}`;

  const handleScrub = (value: number) => {
    setPlayheadSeconds(value);
    if (videoRef.current) {
      videoRef.current.currentTime = Math.min(value, videoRef.current.duration || durationSeconds);
    }
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (video.paused) {
      void video.play();
    } else {
      video.pause();
    }
  };

  const surfaceCardSx = { borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' };

  return (
    <Card id="timeline" sx={{ display: 'grid', gap: 2 }}>
      <PanelHeader
        title="Scene Timeline"
        description="Generate clips, review outputs, and merge the approved sequence."
        action={
          <Box sx={{ display: 'grid', gap: 0.75 }}>
            <Toolbar>
              {pendingCount > 0 ? (
                <Button variant="primary" type="button" disabled={!canGenerate} onClick={onGenerateAll} title={!canGenerate ? metrics.helperText : undefined}>
                  Generate Scenes
                </Button>
              ) : null}
              {reviewRequired ? (
                <Button variant="primary" type="button" onClick={canApproveSelected ? () => onApproveScene(selectedScene.id) : onSelectNextUnapproved}>
                  {canApproveSelected ? 'Approve Current' : 'Review Next Scene'}
                </Button>
              ) : null}
              {reviewRequired ? (
                <Button variant="secondary" type="button" onClick={onSelectNextUnapproved}>
                  Next Unapproved
                </Button>
              ) : null}
              <Button variant="secondary" type="button" disabled={!allApproved} onClick={onFinalRender} title={mergeBlockedReason}>
                Merge Approved
              </Button>
            </Toolbar>
            <Typography variant="caption" color="text.secondary">{mergeBlockedReason ?? 'All scenes approved. Ready to merge.'}</Typography>
          </Box>
        }
      />
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25 }}>
        <Typography variant="caption" color="text.secondary">{generatedCount} generated</Typography>
        <SegmentedProgress items={timelineSegments} label="Timeline scene state progress" />
        <Typography variant="caption" color="text.secondary">{approvedCount} approved</Typography>
      </Stack>
      {metrics.activeJob ? (
        <HelpText>
          {metrics.activeJob.label}: {metrics.activeJob.message} {metrics.activeJob.etaLabel}.
        </HelpText>
      ) : null}
      {reviewRequired ? <Typography color="text.secondary">Review each generated scene before merging. Approve clips that match the story, or regenerate clips that need another pass.</Typography> : null}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '360px minmax(0, 1fr)' }, gap: 2 }}>
        <Stack aria-label="Scene board" sx={{ gap: 1 }}>
          {scenes.map((scene, index) => (
            <Box
              component="button"
              type="button"
              key={scene.id}
              onClick={() => onSelectScene(scene.id)}
              sx={{
                display: 'grid',
                gridTemplateColumns: '42px 72px minmax(0, 1fr) auto',
                gap: 1.25,
                alignItems: 'center',
                border: 0,
                borderRadius: 1.25,
                p: 1.25,
                color: 'text.primary',
                bgcolor: scene.id === selectedSceneId ? '#31353c' : '#1c2026',
                boxShadow: scene.id === selectedSceneId ? 'inset 3px 0 0 #00f2ff' : undefined,
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              <Typography variant="caption" color="text.secondary">{String(index + 1).padStart(2, '0')}</Typography>
              <ScenePoster scene={scene} />
              <Box>
                <Typography component="strong" sx={{ display: 'block', fontWeight: 900 }}>{scene.title}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{scene.summary}</Typography>
                <Typography variant="caption" color="text.secondary">{scene.durationSeconds}s · {scene.clip?.frameCount ?? Math.round(scene.durationSeconds * 24)} frames</Typography>
              </Box>
              <Badge tone={scene.approved ? 'success' : scene.status === 'generated' ? 'warning' : scene.status === 'failed' ? 'danger' : 'neutral'}>
                {scene.approved ? 'approved' : scene.status === 'generated' ? 'needs review' : scene.status}
              </Badge>
            </Box>
          ))}
        </Stack>

        <Box component="article" sx={{ ...surfaceCardSx, display: 'grid', gap: 1.5 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1.5, alignItems: 'flex-start' }}>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: '0.16em', textTransform: 'uppercase', fontWeight: 900 }}>Selected scene</Typography>
              <Typography variant="h6">{selectedScene.title}</Typography>
            </Box>
            <Badge tone={selectedScene.approved ? 'success' : selectedScene.status === 'generated' ? 'warning' : selectedScene.status === 'failed' ? 'danger' : 'neutral'}>
              {selectedScene.approved ? 'approved' : selectedScene.status === 'generated' ? 'needs review' : selectedScene.status}
            </Badge>
          </Stack>
          <Typography color="text.secondary">{selectedScene.summary}</Typography>
          {selectedScene.status === 'generated' && !selectedScene.approved ? <Typography color="text.secondary">Review this clip, then approve it or regenerate it before merging.</Typography> : null}
          {selectedScene.clip?.mimeType.startsWith('video/') ? (
            <>
              <video
                controls
                onTimeUpdate={(event) => setPlayheadSeconds(event.currentTarget.currentTime)}
                poster={selectedScene.clip.posterUrl}
                ref={videoRef}
                src={selectedScene.clip.url}
                title={`${selectedScene.title} generated clip`}
              />
              <Stack direction={{ xs: 'column', md: 'row' }} aria-label="Selected scene playback controls" sx={{ gap: 1, alignItems: 'center' }}>
                <Button variant="ghost" type="button" onClick={togglePlayback} title="Play or pause the selected clip. Shortcut: Space">
                  Play/Pause <ShortcutHint>Space</ShortcutHint>
                </Button>
                <input
                  aria-label={`Scrub ${selectedScene.title}`}
                  max={durationSeconds}
                  min={0}
                  onChange={(event) => handleScrub(Number(event.target.value))}
                  step={0.1}
                  type="range"
                  value={Math.min(playheadSeconds, durationSeconds)}
                />
                <time>{timecode}</time>
              </Stack>
            </>
          ) : (
            <EmptyState title="Preview pending">Generate this scene to create a local clip preview.</EmptyState>
          )}
          <Box aria-label="Scene filmstrip" sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1 }}>
            {scenes.map((scene, index) => (
              <Box
                component="button"
                aria-label={`Open ${scene.title} in preview`}
                key={scene.id}
                onClick={() => onSelectScene(scene.id)}
                sx={{ border: '1px solid', borderColor: scene.id === selectedScene.id ? '#00f2ff' : 'rgb(132 148 149 / 16%)', borderRadius: 1, p: 0.5, bgcolor: '#181c22', cursor: 'pointer' }}
                type="button"
              >
                <ScenePoster scene={scene} />
                <span>{index + 1}</span>
              </Box>
            ))}
          </Box>
          <Toolbar>
            <Button variant="primary" type="button" disabled={!canGenerate || selectedScene.status === 'generating'} onClick={() => onGenerateScene(selectedScene.id)}>
              {selectedScene.status === 'generated' ? 'Reject / Regenerate' : 'Generate Scene'}
            </Button>
            <Button variant="secondary" type="button" disabled={!canApproveSelected} onClick={() => onApproveScene(selectedScene.id)} title={!canApproveSelected ? 'Generate this scene before approval, or select an unapproved clip.' : undefined}>
              Approve Current <ShortcutHint>Enter</ShortcutHint>
            </Button>
            <Button variant="ghost" type="button" disabled title="Duplicate scene editing will be enabled when script versioning lands.">
              Duplicate
            </Button>
            <Button variant="ghost" type="button" disabled title="Delete is disabled in the demo to keep the scripted flow deterministic.">
              Delete
            </Button>
          </Toolbar>
        </Box>
      </Box>

      <Box aria-label="Timeline track" sx={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, scenes.length)}, minmax(96px, 1fr))`, gap: 1, overflowX: 'auto' }}>
        {scenes.map((scene, index) => (
          <Box component="button" type="button" key={scene.id} onClick={() => onSelectScene(scene.id)} sx={{ display: 'grid', gap: 0.5, border: 0, borderRadius: 1, p: 1, color: 'text.primary', bgcolor: scene.status === 'failed' ? 'error.dark' : scene.status === 'generated' ? 'warning.dark' : '#262a31', cursor: 'pointer' }}>
            <Typography variant="caption">{index + 1}</Typography>
            <Typography component="strong" sx={{ fontWeight: 900 }}>{scene.title}</Typography>
          </Box>
        ))}
      </Box>
    </Card>
  );
}

function ScenePoster({ scene }: { scene: StudioScene }) {
  if (scene.clip?.posterUrl) {
    return <Box component="img" alt="" src={scene.clip.posterUrl} sx={{ width: '100%', aspectRatio: '16 / 9', borderRadius: 1, objectFit: 'cover' }} />;
  }
  return (
    <Box component="span" sx={{ display: 'grid', placeItems: 'center', width: '100%', aspectRatio: '16 / 9', borderRadius: 1, color: 'primary.main', bgcolor: scene.status === 'failed' ? 'error.dark' : scene.status === 'generating' ? 'warning.dark' : '#31353c', fontWeight: 900 }}>
      {scene.status === 'generating' ? '...' : scene.title.slice(0, 2)}
    </Box>
  );
}

function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
}
