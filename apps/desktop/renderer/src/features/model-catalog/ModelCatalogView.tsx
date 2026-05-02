import { Alert, Box, Card, CardActionArea, CardActions, CardContent, Chip, Grid, Stack, Typography } from '@mui/material';
import { Actions, Button, Eyebrow, FilterChip, GlassPanel, HeroSection, Progress, StatusChip } from '../../components/ui';
import type { ModelCatalogItem, ModelCatalogModality, ModelCatalogStatus } from '../../lib/studioState';
import { useMemo, useState } from 'react';

type ModelCatalogFilter = ModelCatalogModality | 'all';

type ModelCatalogViewProps = {
  catalog: ModelCatalogItem[];
  catalogInstallAvailable: boolean;
  localFolderImportAvailable: boolean;
  selectedCatalogModelId?: string;
  onDownloadCatalogModel: (catalogModelId: string) => void;
  onImportLocalFolder: () => void;
  onInstallCatalogModel: (catalogModelId: string) => void;
  onOpenModelPage: (url: string) => void;
  onSelectCatalogModel: (catalogModelId: string) => void;
};

const filters: Array<{ id: ModelCatalogFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Video' },
  { id: 'image', label: 'Image' },
  { id: 'text', label: 'Text' }
];

export function ModelCatalogView({
  catalog,
  catalogInstallAvailable,
  localFolderImportAvailable,
  selectedCatalogModelId,
  onDownloadCatalogModel,
  onImportLocalFolder,
  onInstallCatalogModel,
  onOpenModelPage,
  onSelectCatalogModel
}: ModelCatalogViewProps) {
  const [filter, setFilter] = useState<ModelCatalogFilter>('all');
  const visibleModels = useMemo(
    () => (filter === 'all' ? catalog : catalog.filter((model) => model.modality === filter)),
    [catalog, filter]
  );
  const selectedModel = catalog.find((model) => model.id === selectedCatalogModelId) ?? catalog[0];

  return (
    <Box>
      <HeroSection
        eyebrow="Local Model Catalog"
        title="Add real video, image, and text models"
        description="Choose a downloadable local model template, import an existing plugin folder, or open the official source for details."
        actions={
          <Button
            variant="secondary"
            type="button"
            disabled={!localFolderImportAvailable}
            onClick={onImportLocalFolder}
            title={!localFolderImportAvailable ? 'Open the desktop Electron app to import local model folders.' : undefined}
          >
            Import Local Folder
          </Button>
        }
      />

      <Grid component="section" container spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, lg: 8 }}>
        <GlassPanel>
          <Stack direction={{ xs: 'column', md: 'row' }} sx={{ justifyContent: 'space-between', gap: 1.5, alignItems: 'flex-start', mb: 1.75 }}>
            <Box>
              <Eyebrow>Available Models</Eyebrow>
              <Typography variant="h5">Downloadable Templates</Typography>
            </Box>
            <Box role="group" aria-label="Model modality filters" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
              {filters.map((item) => (
                <FilterChip active={filter === item.id} aria-pressed={filter === item.id} key={item.id} onClick={() => setFilter(item.id)} type="button">
                  {item.label}
                </FilterChip>
              ))}
            </Box>
          </Stack>

          <Grid container spacing={2}>
            {visibleModels.map((model) => (
              <Grid size={{ xs: 12, md: 6 }} key={model.id}>
              <ModelCatalogCard
                catalogInstallAvailable={catalogInstallAvailable}
                model={model}
                onDownloadCatalogModel={onDownloadCatalogModel}
                onInstallCatalogModel={onInstallCatalogModel}
                onOpenModelPage={onOpenModelPage}
                onSelectCatalogModel={onSelectCatalogModel}
                selected={model.id === selectedCatalogModelId}
              />
              </Grid>
            ))}
          </Grid>
        </GlassPanel>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
        <GlassPanel>
          <Eyebrow>Selection Detail</Eyebrow>
          <Typography variant="h5" sx={{ mb: 1.5 }}>{selectedModel?.name ?? 'Select a model'}</Typography>
          {selectedModel ? (
            <Stack sx={{ gap: 1.75 }}>
              {!catalogInstallAvailable ? (
                <Alert severity="info" role="status">
                  Start the desktop companion or open the Electron desktop app to install catalog templates. Browser preview can only browse the catalog.
                </Alert>
              ) : null}
              {catalogInstallAvailable && !localFolderImportAvailable ? (
                <Alert severity="info" role="status">
                  Local companion detected. Catalog installs can run from this web view, but folder import still requires the desktop app's native picker.
                </Alert>
              ) : null}
              <Alert severity={getCatalogAlertSeverity(selectedModel.status)}>
                {selectedModel.statusMessage}
              </Alert>
              {getCatalogProgressValue(selectedModel) !== undefined ? (
                <Stack role="status" aria-live="polite" sx={{ gap: 1, borderRadius: 1, p: 2, bgcolor: 'rgb(0 242 255 / 8%)', boxShadow: 'inset 0 0 0 1px rgb(0 242 255 / 24%)' }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                    <Typography component="strong" sx={{ fontWeight: 900 }}>{selectedModel.status === 'downloading' ? 'Downloading weights' : 'Validating model'}</Typography>
                    <Typography color="primary" sx={{ fontWeight: 900 }}>{getCatalogProgressValue(selectedModel)}%</Typography>
                  </Stack>
                  <Progress value={getCatalogProgressValue(selectedModel) ?? 0} label={`${selectedModel.name} ${selectedModel.status} progress`} />
                </Stack>
              ) : null}
              {selectedModel.requiredLocalFiles ? (
                <Box sx={{ display: 'grid', gap: 1, p: 1.5, borderRadius: 1.75, bgcolor: 'rgb(255 255 255 / 4%)', boxShadow: 'inset 0 0 0 1px rgb(132 148 149 / 16%)' }}>
                  <Eyebrow>Required Local Files</Eyebrow>
                  <ul>
                    {selectedModel.requiredLocalFiles.map((file) => (
                      <li key={file}><code>{file}</code></li>
                    ))}
                  </ul>
                  <Typography color="text.secondary">{getRequiredFilesHelpText(selectedModel.status)}</Typography>
                </Box>
              ) : null}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                <Chip color="primary" label={selectedModel.modality.toUpperCase()} size="small" />
                <Chip label={selectedModel.license} size="small" variant="outlined" />
                {selectedModel.recommended ? <Chip color="success" label="Recommended" size="small" variant="outlined" /> : null}
              </Box>
              <Stack sx={{ gap: 1.25 }}>
                {selectedModel.warnings.map((warning) => (
                  <Alert key={warning} severity="warning">
                    {warning}
                  </Alert>
                ))}
              </Stack>
              <Button variant="secondary" type="button" onClick={() => onOpenModelPage(selectedModel.sourceUrl)}>
                Open Official Source
              </Button>
            </Stack>
          ) : null}
        </GlassPanel>
        </Grid>
      </Grid>
    </Box>
  );
}

function ModelCatalogCard({
  model,
  selected,
  catalogInstallAvailable,
  onDownloadCatalogModel,
  onInstallCatalogModel,
  onOpenModelPage,
  onSelectCatalogModel
}: {
  model: ModelCatalogItem;
  selected: boolean;
  catalogInstallAvailable: boolean;
  onDownloadCatalogModel: (catalogModelId: string) => void;
  onInstallCatalogModel: (catalogModelId: string) => void;
  onOpenModelPage: (url: string) => void;
  onSelectCatalogModel: (catalogModelId: string) => void;
}) {
  const handleSelect = () => onSelectCatalogModel(model.id);

  return (
    <Card
      aria-label={`Select ${model.name}`}
      component="article"
      sx={{
        display: 'grid',
        gap: 1.75,
        p: 0,
        borderRadius: 2,
        bgcolor: '#31353c',
        boxShadow: selected ? 'inset 0 0 0 1px #00f2ff, 0 18px 60px rgb(0 0 0 / 22%)' : 'inset 0 0 0 1px rgb(132 148 149 / 16%)',
        overflow: 'hidden'
      }}
    >
      <CardActionArea aria-pressed={selected} onClick={handleSelect} sx={{ alignItems: 'stretch', justifyContent: 'stretch', color: 'inherit', textAlign: 'left' }}>
        <CardContent sx={{ display: 'grid', gap: 1.75, width: '100%', p: 2 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1.5, alignItems: 'flex-start' }}>
            <Box>
              <Typography color="primary" variant="caption" sx={{ fontWeight: 900, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{model.modality}</Typography>
              <Typography component="h3" variant="h6">{model.name}</Typography>
              <Typography color="text.secondary" variant="body2">{model.taskLabel}</Typography>
            </Box>
            <StatusChip status={model.status === 'ready' ? 'ready' : model.status === 'failed' ? 'failed' : model.status === 'validating' || model.status === 'downloading' ? 'rendering' : model.status === 'needs-download' ? 'queued' : 'active'}>
              {getCatalogStatusLabel(model.status)}
            </StatusChip>
          </Stack>
          <Grid component="dl" container spacing={1.25} sx={{ m: 0 }}>
            {[
              ['License', model.license],
              ['Runtime', model.runtime],
              ['Framework', model.framework],
              ['Hardware', model.hardwareLabel]
            ].map(([label, value]) => (
              <Grid size={6} component="div" key={label} sx={{ borderRadius: 1.25, p: 1.25, bgcolor: '#262a31' }}>
                <Typography component="dt" variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>{label}</Typography>
                <Typography component="dd" sx={{ m: 0.5 }}>{value}</Typography>
              </Grid>
            ))}
          </Grid>
          <Alert severity={getCatalogAlertSeverity(model.status)}>
            {model.statusMessage}
          </Alert>
          {getCatalogProgressValue(model) !== undefined ? (
            <Stack role="status" aria-live="polite" sx={{ gap: 1, p: 1, borderRadius: 1, bgcolor: 'rgb(0 242 255 / 8%)' }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography component="strong" sx={{ fontWeight: 900 }}>{model.status === 'downloading' ? 'Downloading' : 'Validating'}</Typography>
                <Typography color="primary" sx={{ fontWeight: 900 }}>{getCatalogProgressValue(model)}%</Typography>
              </Stack>
              <Progress value={getCatalogProgressValue(model) ?? 0} label={`${model.name} ${model.status} progress`} />
            </Stack>
          ) : null}
        </CardContent>
      </CardActionArea>
      <CardActions sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', px: 2, pb: 2 }}>
        {model.installMode === 'template' ? (
          model.status === 'ready' ? (
            <Box component="span" role="status" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 36, borderRadius: 999, px: 1.75, color: 'success.main', bgcolor: 'rgb(126 216 170 / 12%)', boxShadow: 'inset 0 0 0 1px rgb(126 216 170 / 34%)', fontSize: '0.82rem', fontWeight: 900 }}>Installed locally</Box>
          ) : (
            <>
              <Button
                variant="primary"
                type="button"
                disabled={isCatalogDownloadDisabled(model.status, catalogInstallAvailable)}
                onClick={(event) => {
                  event.stopPropagation();
                  onDownloadCatalogModel(model.id);
                }}
                title={!catalogInstallAvailable ? 'Start the desktop companion or open the desktop app if this download cannot connect.' : undefined}
              >
                {getCatalogDownloadLabel(model.status)}
              </Button>
              <Button
                variant="secondary"
                type="button"
                disabled={isCatalogValidationDisabled(model.status, catalogInstallAvailable)}
                onClick={(event) => {
                  event.stopPropagation();
                  onInstallCatalogModel(model.id);
                }}
                title={!catalogInstallAvailable ? 'Start the desktop companion or open the desktop app if this check cannot connect.' : undefined}
              >
                {getCatalogActionLabel(model.status)}
              </Button>
            </>
          )
        ) : (
          <Button variant="secondary" type="button" onClick={(event) => { event.stopPropagation(); onOpenModelPage(model.sourceUrl); }}>
            Open Official Source
          </Button>
        )}
        <Button variant="ghost" type="button" onClick={(event) => { event.stopPropagation(); onOpenModelPage(model.sourceUrl); }}>
          Official Source
        </Button>
      </CardActions>
    </Card>
  );
}

export function getCatalogActionLabel(status: ModelCatalogStatus): string {
  switch (status) {
    case 'available':
      return 'Check local files';
    case 'needs-download':
    case 'failed':
      return 'Check again';
    case 'downloading':
      return 'Waiting for download';
    case 'validating':
      return 'Checking files...';
    case 'ready':
      return 'Ready to use';
    case 'gated':
      return 'Access required';
    default: {
      const exhaustiveStatus: never = status;
      return exhaustiveStatus;
    }
  }
}

export function getCatalogDownloadLabel(status: ModelCatalogStatus): string {
  switch (status) {
    case 'available':
      return 'Set up model';
    case 'needs-download':
      return 'Download missing files';
    case 'failed':
      return 'Retry download';
    case 'downloading':
      return 'Downloading...';
    case 'validating':
      return 'Validating...';
    case 'ready':
      return 'Installed locally';
    case 'gated':
      return 'Access required';
    default: {
      const exhaustiveStatus: never = status;
      return exhaustiveStatus;
    }
  }
}

export function getCatalogStatusLabel(status: ModelCatalogStatus): string {
  switch (status) {
    case 'available':
      return 'Needs setup';
    case 'needs-download':
      return 'Files needed';
    case 'downloading':
      return 'Downloading';
    case 'validating':
      return 'Checking files';
    case 'ready':
      return 'Installed';
    case 'failed':
      return 'Needs attention';
    case 'gated':
      return 'Access required';
    default: {
      const exhaustiveStatus: never = status;
      return exhaustiveStatus;
    }
  }
}

export function getCatalogAlertSeverity(status: ModelCatalogStatus): 'success' | 'warning' | 'error' | 'info' {
  if (status === 'ready') {
    return 'success';
  }
  if (status === 'failed') {
    return 'error';
  }
  if (status === 'needs-download' || status === 'gated') {
    return 'warning';
  }
  return 'info';
}

export function getCatalogProgressValue(model: Pick<ModelCatalogItem, 'status' | 'progressPercent'>): number | undefined {
  if (model.status !== 'downloading' && model.status !== 'validating') {
    return undefined;
  }
  if (typeof model.progressPercent === 'number') {
    return Math.min(100, Math.max(0, model.progressPercent));
  }
  return model.status === 'downloading' ? 35 : 70;
}

export function isCatalogDownloadDisabled(status: ModelCatalogStatus, catalogInstallAvailable: boolean): boolean {
  void catalogInstallAvailable;
  return isCatalogWorkActive(status) || status === 'ready' || status === 'gated';
}

export function isCatalogValidationDisabled(status: ModelCatalogStatus, catalogInstallAvailable: boolean): boolean {
  void catalogInstallAvailable;
  return isCatalogWorkActive(status) || status === 'ready' || status === 'gated';
}

function isCatalogWorkActive(status: ModelCatalogStatus): boolean {
  return status === 'downloading' || status === 'validating';
}

function getRequiredFilesHelpText(status: ModelCatalogStatus): string {
  switch (status) {
    case 'ready':
      return 'These files are present and validated in the local template folder.';
    case 'downloading':
      return 'We are downloading these files into the local template folder.';
    case 'validating':
      return 'We are checking these files before marking the model ready.';
    case 'needs-download':
    case 'failed':
      return 'Download the missing files or add them to this relative path, then check again.';
    case 'available':
      return 'If these files are already on disk, check local files. Otherwise, set up the model to download and validate them automatically.';
    case 'gated':
      return 'Open the official source for access requirements before installing.';
    default: {
      const exhaustiveStatus: never = status;
      return exhaustiveStatus;
    }
  }
}
