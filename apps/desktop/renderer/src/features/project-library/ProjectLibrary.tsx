import { Box, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Actions, Button, DataRow, EmptyState, Eyebrow, FilterChip, GlassPanel, HeroSection, MetadataRow, Progress, StatusChip } from '../../components/ui';
import type { StudioProjectSummary } from '../../lib/studioState';

type ProjectLibraryProps = {
  loading?: boolean;
  onCreateProject: () => void;
  onDeleteProject: (projectId: string) => void;
  onEditProject: (projectId: string) => void;
  onOpenProject: (projectId: string) => void;
  onShareProject: (projectId: string) => void;
  projects: StudioProjectSummary[];
  selectedProjectId?: string;
};

export type ProjectLibraryFilter = 'recent' | 'completed' | 'drafts';

export function ProjectLibrary({
  loading = false,
  onCreateProject,
  onDeleteProject,
  onEditProject,
  onOpenProject,
  onShareProject,
  projects,
  selectedProjectId
}: ProjectLibraryProps) {
  const [filter, setFilter] = useState<ProjectLibraryFilter>('recent');
  const filteredProjects = filterProjects(projects, filter);
  const featured = filteredProjects[0];
  const rest = filteredProjects.slice(1);
  const activeGenerations = projects.filter((project) => project.status === 'rendering' || project.status === 'queued').length;

  return (
    <Box>
      <HeroSection
        eyebrow="Project Library"
        title={`${activeGenerations} Active Generations`}
        description="All rendering, drafts, and failed experiments in one local-first library."
        actions={
          <>
          <FilterChip active={filter === 'recent'} type="button" onClick={() => setFilter('recent')}>Recent</FilterChip>
          <FilterChip active={filter === 'completed'} type="button" onClick={() => setFilter('completed')}>Completed</FilterChip>
          <FilterChip active={filter === 'drafts'} type="button" onClick={() => setFilter('drafts')}>Drafts</FilterChip>
          <Button disabled={loading} type="button" variant="primary" onClick={onCreateProject}>Create Project</Button>
          </>
        }
      />

      {featured ? (
        <>
          <GlassPanel sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.4fr 0.8fr' }, gap: 1.75, alignItems: 'center', mb: 2 }}>
            <Box>
              <Eyebrow>Featured {filter === 'recent' ? 'Recent' : filter === 'completed' ? 'Completed' : 'Draft'}</Eyebrow>
              <Typography variant="h4" component="h2">{featured.title}</Typography>
              <Typography color="text.secondary">{featured.updatedLabel} · SEED: {featured.seed}</Typography>
              <MetadataRow>
                <span>{featured.durationLabel}</span>
                <span>{featured.language}</span>
                <span>{featured.formatLabel}</span>
              </MetadataRow>
            </Box>
            <Stack sx={{ gap: 1.5 }}>
              <StatusChip status={featured.status}>{featured.status}</StatusChip>
              <Progress value={featured.progress ?? 100} label={`${featured.title} progress`} />
              <Actions>
                <Button variant="primary" type="button" onClick={() => onOpenProject(featured.id)}>Open</Button>
                <Button variant="ghost" type="button" onClick={() => onEditProject(featured.id)}>Edit</Button>
                <Button variant="danger" type="button" onClick={() => onDeleteProject(featured.id)}>Delete</Button>
              </Actions>
            </Stack>
          </GlassPanel>

          <Box component="section" aria-label="All projects" sx={{ display: 'grid', gap: 1.25 }}>
            {rest.map((project) => (
              <DataRow selected={project.id === selectedProjectId} key={project.id}>
                <Box>
                  <StatusChip status={project.status}>{project.status}</StatusChip>
                  <Typography component="strong" sx={{ display: 'block', fontWeight: 900 }}>{project.title}</Typography>
                  <Typography variant="caption" color="text.secondary">{project.updatedLabel} · {project.durationLabel}</Typography>
                </Box>
                <Typography color="text.secondary">{project.language}</Typography>
                <Typography color="text.secondary">{project.formatLabel}</Typography>
                <Actions sx={{ justifyContent: 'flex-end' }}>
                  <Button variant="ghost" type="button" onClick={() => onOpenProject(project.id)}>Open</Button>
                  <Button variant="ghost" type="button" onClick={() => onEditProject(project.id)}>Edit</Button>
                  <Button variant="ghost" type="button" onClick={() => onShareProject(project.id)}>Share</Button>
                </Actions>
              </DataRow>
            ))}
          </Box>
        </>
      ) : (
        <GlassPanel>
          <EmptyState title="No projects match this filter">Try another project filter or create a new project.</EmptyState>
          <Box sx={{ mt: 1.75 }}>
            <Button type="button" variant="primary" onClick={onCreateProject}>Create Project</Button>
          </Box>
        </GlassPanel>
      )}
    </Box>
  );
}

export function filterProjects(projects: StudioProjectSummary[], filter: ProjectLibraryFilter): StudioProjectSummary[] {
  if (filter === 'completed') {
    return projects.filter((project) => project.status === 'completed');
  }
  if (filter === 'drafts') {
    return projects.filter((project) => project.status === 'draft');
  }
  return projects;
}
