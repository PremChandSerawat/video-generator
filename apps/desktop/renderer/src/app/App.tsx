import { Box, Grid, MenuItem, TextField, Typography } from '@mui/material';
import { Button, Modal, ShortcutHint } from '../components/ui';
import { JobDetailView } from '../features/job-detail/JobDetailView';
import { ModelCatalogView } from '../features/model-catalog/ModelCatalogView';
import { ProjectDashboardView } from '../features/project-library/ProjectDashboardView';
import { ProjectFormDialog } from '../features/project-library/ProjectFormDialog';
import { ProjectLibrary } from '../features/project-library/ProjectLibrary';
import { QueueManager } from '../features/queue-manager/QueueManager';
import { RenderGallery } from '../features/render-gallery/RenderGallery';
import { SharePublishConsole } from '../features/share-console/SharePublishConsole';
import { StudioNavShell } from '../features/studio-shell/StudioNavShell';
import { VersionHistoryModal } from '../features/version-history/VersionHistoryModal';
import { WorkspaceView } from '../features/workspace/WorkspaceView';
import { getQueueSummary, getStudioMetrics, getStudioWorkflowSteps, type StudioView } from '../lib/studioState';
import { useStudioStore } from '../store/useStudioStore';
import { useEffect, useMemo } from 'react';

export function App() {
  const studio = useStudioStore((state) => state);
  const metrics = getStudioMetrics(studio);
  const workflowSteps = getStudioWorkflowSteps(studio);
  const selectedScene = studio.scenes.find((scene) => scene.id === studio.selectedSceneId) ?? studio.scenes[0];
  const queueSummary = getQueueSummary(studio);
  const previewTextAvailable = typeof window !== 'undefined' && !window.videoApp;

  const openModelPage = (sourceUrl: string) => {
    window.open(sourceUrl, '_blank', 'noopener,noreferrer');
  };

  const commands = useMemo(
    () => [
      { id: 'go-workspace', label: 'Open Workspace', shortcut: '1', action: () => studio.setView('workspace') },
      { id: 'go-models', label: 'Open Model Catalog', shortcut: '2', action: () => studio.setView('models') },
      { id: 'go-projects', label: 'Open Projects Library', shortcut: '3', action: () => studio.setView('projects') },
      { id: 'go-gallery', label: 'Open Render Gallery', shortcut: '4', action: () => studio.setView('gallery') },
      { id: 'go-queue', label: 'Open Queue Manager', shortcut: '5', action: () => studio.setView('queue') },
      { id: 'go-review', label: 'Open Job Review', shortcut: '6', action: () => studio.setView('job-detail') },
      { id: 'go-share', label: 'Open Publish Console', shortcut: '7', action: () => studio.setView('share') },
      { id: 'primary', label: metrics.primaryActionLabel, shortcut: 'P', action: studio.runPrimaryAction },
      { id: 'next-review', label: 'Select Next Unapproved Scene', shortcut: 'N', action: studio.selectNextUnapprovedScene },
      { id: 'export-modal', label: 'Open Export Settings', shortcut: 'E', action: () => studio.setExportModalOpen(true) }
    ],
    [metrics.primaryActionLabel, studio]
  );

  useEffect(() => {
    void studio.loadProjects();
  }, [studio.loadProjects]);

  useEffect(() => {
    window.latentStudioDebug = {
      getSnapshot: () => {
        const selectedProject = studio.selectedProject;
        const textModels = studio.modelCatalog.filter((model) => model.modality === 'text');
        const selectedTextModelId = selectedProject?.settings.textModelId ?? textModels.find((model) => model.status === 'ready')?.id ?? textModels[0]?.id;
        const selectedTextModel = textModels.find((model) => model.id === selectedTextModelId);
        return {
          activeView: studio.activeView,
          companionAvailable: studio.companionAvailable,
          desktopApiAvailable: Boolean(window.videoApp),
          previewTextAvailable,
          projectError: studio.projectError,
          projectLoading: studio.projectLoading,
          selectedProjectId: studio.selectedProjectId,
          selectedTextModel: selectedTextModel
            ? {
                id: selectedTextModel.id,
                name: selectedTextModel.name,
                status: selectedTextModel.status,
                statusMessage: selectedTextModel.statusMessage,
                taskLabel: selectedTextModel.taskLabel,
                usableForPreview: selectedTextModel.status === 'ready' || previewTextAvailable
              }
            : undefined,
          textModels: textModels.map((model) => ({
            id: model.id,
            name: model.name,
            status: model.status,
            statusMessage: model.statusMessage,
            taskLabel: model.taskLabel
          }))
        };
      }
    };
    return () => {
      delete window.latentStudioDebug;
    };
  }, [previewTextAvailable, studio]);

  useEffect(() => {
    const unsubscribe = window.videoApp?.jobs.onProgress(studio.applyJobProgress);
    return () => unsubscribe?.();
  }, [studio.applyJobProgress]);

  useEffect(() => {
    const unsubscribe = window.videoApp?.models.onProgress?.(studio.applyModelDownloadProgress);
    if (unsubscribe) {
      return () => unsubscribe();
    }
    if (!studio.companionAvailable || typeof EventSource === 'undefined') {
      return undefined;
    }

    const companionEvents = new EventSource('http://127.0.0.1:8727/events');
    const handleModelProgress = (event: MessageEvent<string>) => {
      studio.applyModelDownloadProgress(JSON.parse(event.data));
    };
    companionEvents.addEventListener('model.download.progress', handleModelProgress);
    companionEvents.onerror = () => companionEvents.close();
    return () => companionEvents.close();
  }, [studio.applyModelDownloadProgress, studio.companionAvailable]);

  useEffect(() => {
    if (window.videoApp || studio.companionAvailable) {
      void studio.refreshInstalledModels();
    }
  }, [studio.refreshInstalledModels, studio.companionAvailable]);

  useEffect(() => {
    let cancelled = false;
    const checkCompanion = () => void studio.refreshCompanionHealth().then(() => {
      if (!cancelled) {
        return;
      }
    });
    checkCompanion();
    const intervalId = window.setInterval(checkCompanion, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    const isTextEntry = (target: EventTarget | null) =>
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTextEntry(event.target)) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        studio.setCommandPaletteOpen(true);
      }
      if (event.key === 'Escape') {
        studio.setCommandPaletteOpen(false);
        studio.setExportModalOpen(false);
        studio.setVersionHistoryOpen(false);
      }
      if (event.key === 'Enter' && studio.activeView === 'workspace' && selectedScene?.clip && !selectedScene.approved) {
        event.preventDefault();
        studio.approveSceneById(selectedScene.id);
      }
      if (event.altKey && ['1', '2', '3', '4', '5', '6', '7'].includes(event.key)) {
        event.preventDefault();
        const views: StudioView[] = ['workspace', 'models', 'projects', 'gallery', 'queue', 'job-detail', 'share'];
        studio.setView(views[Number(event.key) - 1]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [studio, selectedScene?.id, selectedScene?.approved, selectedScene?.clip]);

  return (
    <StudioNavShell
      activeView={studio.activeView}
      onCommandOpen={() => studio.setCommandPaletteOpen(true)}
      onViewChange={studio.setView}
    >
      {studio.activeView === 'workspace' ? (
        <WorkspaceView
            canGenerate={studio.canGenerate}
            finalRenderAvailable={Boolean(studio.finalRender)}
            metrics={metrics}
            modelSettings={studio.modelSettings}
            models={studio.models}
            selectedModelId={studio.selectedModelId}
            selectedSceneId={studio.selectedSceneId}
            scenes={studio.scenes}
            workflowSteps={workflowSteps}
            onApproveScene={studio.approveSceneById}
            onGenerateScene={(sceneId) => void studio.generateScene(sceneId)}
            onInstallDemoModel={studio.installDemoModel}
            onFinalRender={() => void studio.generateFinalRender()}
            onOpenHistory={() => studio.setVersionHistoryOpen(true)}
            onOpenModels={() => studio.setView('models')}
            onPrimaryAction={studio.runPrimaryAction}
            onSelectScene={studio.selectSceneById}
          />
      ) : null}
      {studio.activeView === 'models' ? (
        <ModelCatalogView
          catalog={studio.modelCatalog}
          catalogInstallAvailable={Boolean(window.videoApp) || studio.companionAvailable}
          localFolderImportAvailable={Boolean(window.videoApp)}
          selectedCatalogModelId={studio.selectedCatalogModelId}
          onDownloadCatalogModel={(catalogModelId) => void studio.downloadCatalogModel(catalogModelId)}
          onImportLocalFolder={() => void studio.installLocalModel()}
          onInstallCatalogModel={(catalogModelId) => void studio.installCatalogModel(catalogModelId)}
          onOpenModelPage={openModelPage}
          onSelectCatalogModel={studio.selectCatalogModelById}
        />
      ) : null}
      {studio.activeView === 'projects' ? (
        <ProjectLibrary
          loading={studio.projectLoading}
          projects={studio.projects}
          selectedProjectId={studio.selectedProjectId}
          onCreateProject={studio.openCreateProjectDialog}
          onDeleteProject={(projectId) => void studio.deleteProject(projectId)}
          onEditProject={studio.openEditProjectDialog}
          onOpenProject={(projectId) => void studio.openProject(projectId)}
          onShareProject={() => studio.setView('share')}
        />
      ) : null}
      {studio.activeView === 'project-dashboard' ? (
        <ProjectDashboardView
          loading={studio.projectLoading}
          project={studio.selectedProject}
          projectError={studio.projectError}
          previewTextAvailable={previewTextAvailable}
          textModels={studio.modelCatalog.filter((model) => model.modality === 'text')}
          onBack={() => studio.setView('projects')}
          onBreakIntoScenes={(projectId, prompt, modelId) => void studio.breakProjectIntoScenes(projectId, prompt, modelId)}
          onEdit={studio.openEditProjectDialog}
          onGenerateCharacters={(projectId, prompt, modelId) => void studio.generateProjectCharacters(projectId, prompt, modelId)}
          onGenerateScript={(projectId, prompt, config, modelId) => void studio.generateProjectScript(projectId, prompt, config, modelId)}
          onOpenModels={() => studio.setView('models')}
          onRenderVideo={(input) => void studio.sendProjectPrompt(input)}
          onSendPrompt={(input) => void studio.sendProjectPrompt(input)}
          onTextModelChange={(projectId, modelId) => void studio.setProjectTextModel(projectId, modelId)}
        />
      ) : null}
      {studio.activeView === 'gallery' ? <RenderGallery renders={studio.renders} onOpenJob={() => studio.setView('job-detail')} /> : null}
      {studio.activeView === 'job-detail' ? (
        <JobDetailView
          finalRender={studio.finalRender}
          jobDetail={studio.jobDetail}
          onOpenShare={() => studio.setView('share')}
          onOpenVersions={() => studio.setVersionHistoryOpen(true)}
        />
      ) : null}
      {studio.activeView === 'queue' ? <QueueManager jobs={studio.queueJobs} summary={queueSummary} /> : null}
      {studio.activeView === 'share' ? (
        <SharePublishConsole
          exportSettings={studio.exportSettings}
          finalRender={studio.finalRender}
          shareSettings={studio.shareSettings}
          onDownload={studio.downloadFinalRender}
        />
      ) : null}
      <Modal
        footer={
          <>
            <Button variant="ghost" type="button" onClick={() => studio.setExportModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="button" disabled={!studio.finalRender} onClick={studio.downloadFinalRender}>
              Download {studio.exportSettings.format.toUpperCase()}
            </Button>
          </>
        }
        onClose={() => studio.setExportModalOpen(false)}
        open={studio.exportModalOpen}
        title="Export Settings"
      >
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField select fullWidth label="Format" value={studio.exportSettings.format} onChange={(event) => studio.updateExportSettings({ format: event.target.value as 'webm' | 'mp4' })}>
              <MenuItem value="webm">WebM preview</MenuItem>
              <MenuItem value="mp4">MP4 handoff</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField select fullWidth label="Quality" value={studio.exportSettings.quality} onChange={(event) => studio.updateExportSettings({ quality: event.target.value as 'draft' | 'standard' | 'high' })}>
              <MenuItem value="draft">Draft</MenuItem>
              <MenuItem value="standard">Standard</MenuItem>
              <MenuItem value="high">High</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField select fullWidth label="Resolution" value={studio.exportSettings.resolution} onChange={(event) => studio.updateExportSettings({ resolution: event.target.value })}>
              <MenuItem value="1024x576">1024 x 576</MenuItem>
              <MenuItem value="1280x720">1280 x 720</MenuItem>
              <MenuItem value="1920x1080">1920 x 1080</MenuItem>
            </TextField>
          </Grid>
          {[
            ['Duration', `${studio.finalRender?.durationSeconds ?? 0}s`],
            ['Estimated size', `${studio.exportSettings.estimatedSizeMb} MB`]
          ].map(([label, value]) => (
            <Grid size={{ xs: 12, md: 6 }} key={label}>
              <Box sx={{ borderRadius: 1.25, p: 1.25, bgcolor: '#31353c' }}>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>{label}</Typography>
                <Typography>{value}</Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Modal>
      <VersionHistoryModal open={studio.versionHistoryOpen} versions={studio.versionHistory} onClose={() => studio.setVersionHistoryOpen(false)} />
      <ProjectFormDialog
        loading={studio.projectLoading}
        mode={studio.projectDialogMode ?? 'create'}
        onClose={studio.closeProjectDialog}
        onCreate={(input) => void studio.createProject(input)}
        onUpdate={(input) => void studio.updateProject(input)}
        open={studio.projectDialogOpen}
        project={studio.selectedProject}
      />
      <Modal onClose={() => studio.setCommandPaletteOpen(false)} open={studio.commandPaletteOpen} title="Command Palette">
        <Box sx={{ display: 'grid', gap: 1 }}>
          {commands.map((command) => (
            <Box
              component="button"
              key={command.id}
              onClick={() => {
                command.action();
                studio.setCommandPaletteOpen(false);
              }}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                border: '1px solid rgb(132 148 149 / 16%)',
                borderRadius: 1.25,
                p: 1.5,
                color: 'text.primary',
                bgcolor: '#1c2026',
                cursor: 'pointer',
                '&:hover': { bgcolor: '#31353c' }
              }}
              type="button"
            >
              <span>{command.label}</span>
              <ShortcutHint>{command.shortcut}</ShortcutHint>
            </Box>
          ))}
        </Box>
      </Modal>
    </StudioNavShell>
  );
}
