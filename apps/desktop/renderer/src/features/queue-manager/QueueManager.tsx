import { Alert, Box, Grid, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { Button, GlassPanel, HeroSection, Progress, StatTile, StatusChip } from '../../components/ui';
import type { BatchQueueJob } from '../../lib/studioState';

type QueueManagerProps = {
  jobs: BatchQueueJob[];
  summary: { total: number; rendering: number; failed: number; queued: number; completed: number };
};

export function QueueManager({ jobs, summary }: QueueManagerProps) {
  return (
    <Box>
      <HeroSection
        eyebrow="Production Pipeline"
        title="Queue Manager"
        description={`${summary.rendering} active · ${summary.queued} queued · ${summary.failed} errors`}
        actions={
          <>
          <Button variant="ghost" type="button" disabled title="Pause all is disabled in the local demo.">Pause All</Button>
          <Button variant="ghost" type="button" disabled title="Resume all is disabled in the local demo.">Resume All</Button>
          <Button variant="secondary" type="button" disabled title="Retry failed jobs is not connected yet.">Retry Failed</Button>
          </>
        }
      />
      <Grid component="section" container spacing={1.5} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}><StatTile label="GPU Load" value="94.2%" detail="memory" /></Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}><StatTile label="Network Flow" value="8.4 GB/s" detail="cloud upload" /></Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}><StatTile label="VRAM Usage" value="22/24 GB" detail="dynamic form" /></Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}><StatTile label="Queue Errors" value={String(summary.failed).padStart(2, '0')} detail="warning" /></Grid>
      </Grid>
      <Alert severity={getQueueSummarySeverity(summary)} sx={{ mb: 2 }}>
        {summary.failed > 0
          ? `${summary.failed} queue job needs attention before publish.`
          : summary.rendering > 0 || summary.queued > 0
            ? `${summary.rendering + summary.queued} jobs are still moving through the render pipeline.`
            : 'Queue is clear and ready for delivery.'}
      </Alert>
      <GlassPanel sx={{ overflowX: 'auto' }}>
        <Table size="small" aria-label="Batch export queue">
          <TableHead>
            <TableRow>
              <TableCell>Job</TableCell>
              <TableCell>Stage</TableCell>
              <TableCell>Formats</TableCell>
              <TableCell>ETA</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Progress</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {jobs.map((job) => (
              <TableRow key={job.id}>
                <TableCell>
                  <strong>{job.name}</strong>
                  <small>PRIORITY: {job.priority} · {job.durationLabel}</small>
                </TableCell>
                <TableCell>{job.stage}</TableCell>
                <TableCell>{job.formats.join(' / ')}</TableCell>
                <TableCell>{job.etaLabel}</TableCell>
                <TableCell><StatusChip status={job.status}>{job.status}</StatusChip></TableCell>
                <TableCell><Progress value={job.progress} label={`${job.name} progress`} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </GlassPanel>
    </Box>
  );
}

export function getQueueSummarySeverity(summary: QueueManagerProps['summary']): 'success' | 'info' | 'error' {
  if (summary.failed > 0) {
    return 'error';
  }
  if (summary.rendering > 0 || summary.queued > 0) {
    return 'info';
  }
  return 'success';
}
