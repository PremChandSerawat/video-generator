import { Box, CardContent, Grid, MenuItem, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Button, Eyebrow, HelpText } from '../../components/ui';
import { studioSurfaces } from '../../theme/studioTheme';
import type { GenerateProjectScriptInput, ScriptGenerationConfig } from '../../../../../../packages/protocol/src/ipcContracts';
import {
  scriptAudienceOptions,
  scriptCategoryOptions,
  scriptFormatOptions,
  scriptGenreOptions,
  scriptStructureOptions,
  scriptToneOptions
} from '../../../../../../packages/protocol/src/ipcContracts';

type ScriptCreationComposerProps = {
  initialConfig?: ScriptGenerationConfig;
  latestScriptExists: boolean;
  loading: boolean;
  modelId?: string;
  modelSelected: boolean;
  projectId: string;
  projectTitle: string;
  onGenerateScript: (input: GenerateProjectScriptInput) => void;
};

type ScriptGenerationRequestInput = {
  config: ScriptGenerationConfig;
  modelId?: string;
  objective: string;
  projectId: string;
};

export function ScriptCreationComposer({
  initialConfig,
  latestScriptExists,
  loading,
  modelId,
  modelSelected,
  projectId,
  projectTitle,
  onGenerateScript
}: ScriptCreationComposerProps) {
  const [objective, setObjective] = useState('');
  const [config, setConfig] = useState<ScriptGenerationConfig>(() => initialConfig ?? createDefaultScriptGenerationConfig());
  const trimmedObjective = objective.trim();
  const canGenerate = Boolean(trimmedObjective && config.category && config.genre && modelSelected && !loading);

  const updateConfig = <K extends keyof ScriptGenerationConfig>(key: K, value: ScriptGenerationConfig[K]) => {
    setConfig((current) => ({ ...current, [key]: value }));
  };

  return (
    <Box component="section" aria-labelledby="story-writer-title" sx={{ border: `1px solid ${studioSurfaces.border}`, borderRadius: 1.5, bgcolor: studioSurfaces.mid }}>
      <CardContent sx={{ display: 'grid', gap: 2, p: 2, '&:last-child': { pb: 2 } }}>
        <Box sx={{ display: { xs: 'grid', md: 'flex' }, justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
          <Box sx={{ display: 'grid', gap: 0.5 }}>
            <Eyebrow>Story Writer</Eyebrow>
            <Typography id="story-writer-title" variant="h5" component="h2">
              Configure the story writer
            </Typography>
            <HelpText>
              Choose the story category, genre, and production rules before running the end-to-end story-to-video workflow for {projectTitle}.
            </HelpText>
          </Box>
          <Button
            disabled={!canGenerate}
            type="button"
            variant="primary"
            onClick={() => onGenerateScript(createScriptGenerationRequest({ config, modelId, objective: trimmedObjective, projectId }))}
            sx={{ minHeight: 44, width: { xs: '100%', md: 'auto' } }}
          >
            {latestScriptExists ? 'Revise Story Video' : 'Generate Story Video'}
          </Button>
        </Box>

        <TextField
          fullWidth
          label="Story objective"
          minRows={4}
          multiline
          placeholder="Describe the story, premise, conflict, or revision goal."
          required
          value={objective}
          onChange={(event) => setObjective(event.target.value)}
        />

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField fullWidth label="Category" required select value={config.category} onChange={(event) => updateConfig('category', event.target.value as ScriptGenerationConfig['category'])}>
              {scriptCategoryOptions.map((option) => <MenuItem key={option} value={option}>{formatOption(option)}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField fullWidth label="Genre" required select value={config.genre} onChange={(event) => updateConfig('genre', event.target.value as ScriptGenerationConfig['genre'])}>
              {scriptGenreOptions.map((option) => <MenuItem key={option} value={option}>{formatOption(option)}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField fullWidth label="Tone" select value={config.tone} onChange={(event) => updateConfig('tone', event.target.value as ScriptGenerationConfig['tone'])}>
              {scriptToneOptions.map((option) => <MenuItem key={option} value={option}>{formatOption(option)}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField fullWidth label="Audience" select value={config.audience} onChange={(event) => updateConfig('audience', event.target.value as ScriptGenerationConfig['audience'])}>
              {scriptAudienceOptions.map((option) => <MenuItem key={option} value={option}>{formatOption(option)}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField fullWidth label="Structure" select value={config.structure} onChange={(event) => updateConfig('structure', event.target.value as ScriptGenerationConfig['structure'])}>
              {scriptStructureOptions.map((option) => <MenuItem key={option} value={option}>{formatOption(option)}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField fullWidth label="Duration seconds" type="number" value={config.durationSeconds} onChange={(event) => updateConfig('durationSeconds', Number(event.target.value))} slotProps={{ htmlInput: { min: 15, max: 600 } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField fullWidth label="Scene count" type="number" value={config.sceneCount} onChange={(event) => updateConfig('sceneCount', Number(event.target.value))} slotProps={{ htmlInput: { min: 1, max: 12 } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField fullWidth label="Language" value={config.language} onChange={(event) => updateConfig('language', event.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField fullWidth label="Format" select value={config.format} onChange={(event) => updateConfig('format', event.target.value as ScriptGenerationConfig['format'])}>
              {scriptFormatOptions.map((option) => <MenuItem key={option} value={option}>{formatOption(option)}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField fullWidth label="Style preset" value={config.stylePreset} onChange={(event) => updateConfig('stylePreset', event.target.value)} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField fullWidth label="Constraints" placeholder="Optional rules, exclusions, or production notes." value={config.constraints} onChange={(event) => updateConfig('constraints', event.target.value)} />
          </Grid>
        </Grid>
      </CardContent>
    </Box>
  );
}

export function createScriptGenerationRequest({ config, modelId, objective, projectId }: ScriptGenerationRequestInput): GenerateProjectScriptInput {
  return {
    projectId,
    prompt: objective.trim(),
    modelId: modelId || undefined,
    config
  };
}

export function createDefaultScriptGenerationConfig(): ScriptGenerationConfig {
  return {
    category: 'short-film',
    genre: 'drama',
    tone: 'cinematic',
    audience: 'general',
    durationSeconds: 60,
    sceneCount: 4,
    structure: 'three-act',
    language: 'EN-US',
    stylePreset: 'cinematic',
    format: 'standard-video',
    constraints: ''
  };
}

function formatOption(option: string): string {
  return option.split('-').map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`).join(' ');
}
