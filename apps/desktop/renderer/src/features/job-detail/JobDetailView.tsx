import { Box, Grid, Stack, Typography } from '@mui/material';
import { Button, GlassPanel, HeroSection, StatTile, Stepper } from '../../components/ui';
import type { GeneratedClip, JobDetail } from '../../lib/studioState';

type JobDetailViewProps = {
  finalRender?: GeneratedClip;
  jobDetail: JobDetail;
  onOpenShare: () => void;
  onOpenVersions: () => void;
};

export function JobDetailView({ finalRender, jobDetail, onOpenShare, onOpenVersions }: JobDetailViewProps) {
  return (
    <Stack sx={{ gap: 2 }}>
      <HeroSection
        eyebrow="The Latent Studio - Job Detail"
        title={jobDetail.title}
        description={`ID: GEN-OBS-2024-X991-DELTA · ${jobDetail.statusLabel}`}
        actions={
          <>
          <Button variant="ghost" type="button" onClick={onOpenVersions}>Version History</Button>
          <Button variant="primary" type="button" onClick={onOpenShare}>Export Final Video</Button>
          </>
        }
      />
      <Stepper steps={jobDetail.pipeline} />
      <Grid component="section" container spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, md: 7 }}>
        <GlassPanel>
          {finalRender?.mimeType.startsWith('video/') ? (
            <video controls poster={finalRender.posterUrl} src={finalRender.url} title="Final rendered video preview" />
          ) : (
            <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 340, borderRadius: 1.75, color: 'text.secondary', bgcolor: '#10141a' }}>
              <Typography component="strong" sx={{ fontWeight: 900 }}>{jobDetail.timecode} / {jobDetail.durationLabel}</Typography>
            </Box>
          )}
          <Box sx={{ mt: 1.5, borderRadius: 1.25, p: 1.5, color: 'warning.main', bgcolor: 'rgb(134 85 0 / 18%)' }}>
            <Typography component="strong" sx={{ fontWeight: 900 }}>System Log: Auto-Retry Triggered</Typography>
            <Typography>{jobDetail.systemLog}</Typography>
          </Box>
        </GlassPanel>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
        <GlassPanel sx={{ display: 'grid', gap: 1.75 }}>
          <Typography variant="h5">Technical Manifest</Typography>
          <Grid component="dl" container spacing={1.25} sx={{ m: 0 }}>
            {Object.entries(jobDetail.technicalManifest).map(([label, value]) => (
              <Grid key={label} size={6} component="div" sx={{ borderRadius: 1.25, p: 1.25, bgcolor: '#31353c' }}>
                <Typography component="dt" variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>{label}</Typography>
                <Typography component="dd" sx={{ m: 0.5 }}>{value}</Typography>
              </Grid>
            ))}
          </Grid>
          <Typography variant="h5">Scene Analysis</Typography>
          <Stack sx={{ gap: 1.25 }}>
            {jobDetail.sceneAnalysis.map((scene) => (
              <Box key={scene.id} component="article" sx={{ borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' }}>
                <Typography variant="caption" color="text.secondary">{scene.timeRange}</Typography>
                <Typography component="strong" sx={{ display: 'block', fontWeight: 900 }}>{scene.title}</Typography>
                <Typography color="text.secondary">{scene.summary}</Typography>
              </Box>
            ))}
          </Stack>
        </GlassPanel>
        </Grid>
      </Grid>
      <Grid component="section" container spacing={1.5}>
        {jobDetail.stats.map((stat) => (
          <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={stat.label}><StatTile detail="HQ" label={stat.label} value={stat.value} /></Grid>
        ))}
      </Grid>
    </Stack>
  );
}
