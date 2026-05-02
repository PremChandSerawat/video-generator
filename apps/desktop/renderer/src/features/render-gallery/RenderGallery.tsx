import { Box, Grid, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Actions, Button, EmptyState, FilterChip, GlassPanel, HeroSection, MetadataRow, Progress, StatusChip } from '../../components/ui';
import type { RenderGalleryItem } from '../../lib/studioState';

type RenderGalleryProps = {
  renders: RenderGalleryItem[];
  onOpenJob: () => void;
};

export type RenderGalleryFilter = 'All' | '4K' | '1080p' | 'English' | 'Japanese' | 'Spanish';
const galleryFilters: RenderGalleryFilter[] = ['All', '4K', '1080p', 'English', 'Japanese', 'Spanish'];

export function RenderGallery({ renders, onOpenJob }: RenderGalleryProps) {
  const [filter, setFilter] = useState<RenderGalleryFilter>('All');
  const visibleRenders = filterRendersForGallery(renders, filter);

  return (
    <Box>
      <HeroSection
        eyebrow="Render Gallery"
        title="124 Completed Generations"
        description="Review, publish, copy, or re-run completed and in-progress renders."
        actions={
          <>
          {galleryFilters.map((item) => (
            <FilterChip active={filter === item} key={item} type="button" onClick={() => setFilter(item)}>
              {item}
            </FilterChip>
          ))}
          </>
        }
      />

      {visibleRenders.length > 0 ? (
        <Grid component="section" container spacing={2}>
          {visibleRenders.map((render, index) => (
            <Grid size={{ xs: 12, md: 6 }} key={render.id}>
            <GlassPanel sx={{ display: 'grid', gap: 1.75 }}>
              <Box
                component="button"
                onClick={onOpenJob}
                type="button"
                sx={{
                  display: 'grid',
                  placeItems: 'end start',
                  width: '100%',
                  minHeight: 210,
                  border: 0,
                  borderRadius: 1.5,
                  p: 1.75,
                  color: 'primary.main',
                  background: 'radial-gradient(circle at 20% 20%, rgb(126 216 170 / 22%), transparent 28%), linear-gradient(135deg, #10141a, #262a31)',
                  cursor: 'pointer'
                }}
              >
                <Typography component="span" sx={{ fontWeight: 900 }}>{String(index + 1).padStart(2, '0')}</Typography>
              </Box>
              <Stack sx={{ gap: 1.25 }}>
                <StatusChip status={render.status === 'in-progress' ? 'rendering' : render.status === 'completed' ? 'completed' : 'draft'}>
                  {render.status === 'in-progress' ? 'Generating' : render.status}
                </StatusChip>
                <Typography variant="h5">{render.title}</Typography>
                <MetadataRow>
                  <span>{render.durationLabel}</span>
                  <span>{render.resolutionLabel}</span>
                  <span>{render.languageLabel}</span>
                </MetadataRow>
                {render.progress ? <Progress value={render.progress} label={`${render.title} render progress`} /> : null}
                <Actions>
                  <Button variant="ghost" type="button" onClick={onOpenJob}>Play</Button>
                  <Button variant="ghost" type="button" disabled title="Download from the Publish view after opening a final render.">Download</Button>
                  <Button variant="ghost" type="button" disabled title="Publishing starts from the Publish view after export settings are confirmed.">Publish</Button>
                </Actions>
              </Stack>
            </GlassPanel>
            </Grid>
          ))}
        </Grid>
      ) : (
        <GlassPanel>
          <EmptyState title="No renders match this filter">Choose another gallery filter or generate a new scene from the workspace.</EmptyState>
        </GlassPanel>
      )}
    </Box>
  );
}

export function filterRendersForGallery(renders: RenderGalleryItem[], filter: RenderGalleryFilter): RenderGalleryItem[] {
  if (filter === 'All') {
    return renders;
  }
  if (filter === '4K' || filter === '1080p') {
    return renders.filter((render) => render.resolutionLabel.toLowerCase().includes(filter.toLowerCase()));
  }
  const languageTokenByFilter: Record<Exclude<RenderGalleryFilter, 'All' | '4K' | '1080p'>, string> = {
    English: 'en',
    Japanese: 'jp',
    Spanish: 'es'
  };
  const token = languageTokenByFilter[filter].toLowerCase();
  return renders.filter((render) => render.languageLabel.toLowerCase().includes(token));
}
