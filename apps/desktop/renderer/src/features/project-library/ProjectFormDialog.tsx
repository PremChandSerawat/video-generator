import { Alert, Grid, MenuItem, TextField } from '@mui/material';
import { useEffect, useState } from 'react';
import { Button, Modal } from '../../components/ui';
import type { StudioProjectDetail } from '../../lib/studioState';
import type { CreateProjectInput, UpdateProjectInput } from '../../../../../../packages/protocol/src/ipcContracts';

type ProjectFormDialogProps = {
  loading?: boolean;
  mode: 'create' | 'edit';
  onClose: () => void;
  onCreate: (input: CreateProjectInput) => void;
  onUpdate: (input: UpdateProjectInput) => void;
  open: boolean;
  project?: StudioProjectDetail;
};

type ProjectDraft = {
  aspectRatio: string;
  description: string;
  language: string;
  resolution: string;
  seed: string;
  stylePreset: string;
  title: string;
};

const defaultDraft: ProjectDraft = {
  title: '',
  description: '',
  language: 'EN-US',
  aspectRatio: '16:9',
  resolution: '1024x576',
  seed: '1234',
  stylePreset: 'cinematic'
};

export function ProjectFormDialog({ loading = false, mode, onClose, onCreate, onUpdate, open, project }: ProjectFormDialogProps) {
  const [draft, setDraft] = useState<ProjectDraft>(defaultDraft);
  const seed = Number.parseInt(draft.seed, 10);
  const titleValid = draft.title.trim().length > 0;
  const seedValid = Number.isInteger(seed) && seed >= 0;
  const valid = titleValid && seedValid;

  useEffect(() => {
    if (!open) {
      return;
    }
    setDraft(project ? {
      title: project.title,
      description: project.description,
      language: project.settings.language,
      aspectRatio: project.settings.aspectRatio,
      resolution: project.settings.resolution,
      seed: String(project.settings.seed),
      stylePreset: project.settings.stylePreset
    } : defaultDraft);
  }, [open, project]);

  const submit = () => {
    if (!valid) {
      return;
    }
    const payload = {
      title: draft.title.trim(),
      description: draft.description.trim(),
      settings: {
        language: draft.language,
        aspectRatio: draft.aspectRatio,
        resolution: draft.resolution,
        seed,
        stylePreset: draft.stylePreset.trim() || 'cinematic'
      }
    };
    if (mode === 'create') {
      onCreate(payload);
      return;
    }
    if (project) {
      onUpdate({ projectId: project.id, ...payload });
    }
  };

  return (
    <Modal
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!valid || loading} type="button" variant="primary" onClick={submit}>
            {mode === 'create' ? 'Create Project' : 'Save Project'}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      title={mode === 'create' ? 'Create Project' : 'Edit Project'}
    >
      <Grid container spacing={2}>
        {!titleValid ? (
          <Grid size={12}>
            <Alert severity="info">Give the project a name before saving.</Alert>
          </Grid>
        ) : null}
        <Grid size={12}>
          <TextField
            autoFocus
            fullWidth
            label="Project title"
            value={draft.title}
            onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Description"
            minRows={3}
            multiline
            value={draft.description}
            onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Language"
            value={draft.language}
            onChange={(event) => setDraft((current) => ({ ...current, language: event.target.value }))}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Style preset"
            value={draft.stylePreset}
            onChange={(event) => setDraft((current) => ({ ...current, stylePreset: event.target.value }))}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Aspect ratio"
            select
            value={draft.aspectRatio}
            onChange={(event) => setDraft((current) => ({ ...current, aspectRatio: event.target.value }))}
          >
            <MenuItem value="16:9">16:9 Landscape</MenuItem>
            <MenuItem value="9:16">9:16 Vertical</MenuItem>
            <MenuItem value="1:1">1:1 Square</MenuItem>
            <MenuItem value="21:9">21:9 Cinematic</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Resolution"
            select
            value={draft.resolution}
            onChange={(event) => setDraft((current) => ({ ...current, resolution: event.target.value }))}
          >
            <MenuItem value="1024x576">1024 x 576</MenuItem>
            <MenuItem value="1280x720">1280 x 720</MenuItem>
            <MenuItem value="1920x1080">1920 x 1080</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            error={!seedValid}
            fullWidth
            helperText={seedValid ? 'Used for deterministic local previews.' : 'Seed must be 0 or greater.'}
            label="Seed"
            type="number"
            value={draft.seed}
            onChange={(event) => setDraft((current) => ({ ...current, seed: event.target.value }))}
          />
        </Grid>
      </Grid>
    </Modal>
  );
}
