import { Alert, Box, Chip, Grid, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import { Actions, Button, DataRow, FilterChip, GlassPanel, HeroSection, StatusChip } from '../../components/ui';
import type { ExportSettings, GeneratedClip, ShareSettings } from '../../lib/studioState';

type SharePublishConsoleProps = {
  exportSettings: ExportSettings;
  finalRender?: GeneratedClip;
  shareSettings: ShareSettings;
  onDownload: () => void;
};

export function SharePublishConsole({ exportSettings, finalRender, shareSettings, onDownload }: SharePublishConsoleProps) {
  return (
    <Stack sx={{ gap: 2 }}>
      <HeroSection
        eyebrow="Delivery Console"
        title="Project Obsidian: Sequence 04"
        description={`${shareSettings.finalMasterLabel} · Duration: ${shareSettings.durationLabel} · Codec: ${shareSettings.codecLabel}`}
        actions={
          <>
          <Button variant="ghost" type="button" disabled title="Delivery history is available in the Review view for now.">History</Button>
          <Button variant="primary" type="button" onClick={onDownload} disabled={!finalRender}>{getExportActionLabel(Boolean(finalRender))}</Button>
          </>
        }
      />
      {!finalRender ? (
        <Alert severity="info">
          Generate and merge approved scenes before exporting. Export settings are ready, but there is no final render asset yet.
        </Alert>
      ) : null}
      <Grid component="section" container spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, md: 7 }}>
        <GlassPanel sx={{ display: 'grid', gap: 1.5 }}>
          {finalRender?.mimeType.startsWith('video/') ? (
            <video controls poster={finalRender.posterUrl} src={finalRender.url} title="Publish preview" />
          ) : (
            <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 340, borderRadius: 1.75, color: 'text.secondary', bgcolor: '#10141a' }}>01:14:05 / {shareSettings.durationLabel}</Box>
          )}
          <Actions>
            <Button variant="ghost" type="button" disabled={!finalRender} onClick={onDownload} title={!finalRender ? 'Generate and merge scenes before downloading.' : undefined}>Download</Button>
            <Button variant="ghost" type="button" disabled title="Share links are not connected yet.">Share Link</Button>
            <Button variant="ghost" type="button" disabled title="Archive is not connected yet.">Archive</Button>
          </Actions>
        </GlassPanel>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
        <GlassPanel sx={{ display: 'grid', gap: 1.75 }}>
          <Typography variant="h5">Technical Config</Typography>
          <Box sx={{ borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' }}>
            <Typography component="strong" sx={{ fontWeight: 900 }}>Export Format</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Chip color="primary" label={exportSettings.format.toUpperCase()} size="small" />
              <Chip label="H.264 High Profile" size="small" variant="outlined" />
              <Chip label="HEVC 10-bit" size="small" variant="outlined" />
            </Box>
          </Box>
          <Box sx={{ borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' }}>
            <Typography component="strong" sx={{ fontWeight: 900 }}>Permissions</Typography>
            <Actions sx={{ mt: 1 }}>
              <FilterChip active={shareSettings.permissions === 'restricted'} disabled title="Permission editing is not connected yet.">Restricted</FilterChip>
              <FilterChip active={shareSettings.permissions === 'public'} disabled title="Permission editing is not connected yet.">Public Link</FilterChip>
              <FilterChip active={shareSettings.permissions === 'password'} disabled title="Permission editing is not connected yet.">Password Protected</FilterChip>
            </Actions>
          </Box>
          <Typography variant="h5">Channel Presets</Typography>
          <List dense>
            {shareSettings.channelPresets.map((preset) => (
              <ListItem
                key={preset.id}
                sx={{ borderRadius: 1.25, mb: 1, bgcolor: '#1c2026' }}
                secondaryAction={preset.selected ? <StatusChip status="completed">Selected</StatusChip> : <Button variant="ghost" type="button" disabled title="Preset switching is not connected yet.">Use</Button>}
              >
                <ListItemText primary={preset.label} secondary={preset.detail} />
              </ListItem>
            ))}
          </List>
        </GlassPanel>
        </Grid>
      </Grid>
      <GlassPanel sx={{ display: 'grid', gap: 1.25 }}>
        <Typography variant="h5">Activity Log</Typography>
        {shareSettings.activityLog.map((activity) => (
          <DataRow key={activity.id}>
            <Typography component="strong" sx={{ fontWeight: 900 }}>{activity.label}</Typography>
            <Typography color="text.secondary">{activity.detail}</Typography>
          </DataRow>
        ))}
      </GlassPanel>
    </Stack>
  );
}

export function getExportActionLabel(hasFinalRender: boolean): string {
  return hasFinalRender ? 'Begin Export' : 'Generate Final Render First';
}
