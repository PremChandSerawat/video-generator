import { InMemoryAssetStore } from '../../assets/src/assetStore';
import { PluginRegistry } from '../../core/src/plugins/pluginRegistry';
import { InMemoryJobQueue } from '../../core/src/queue/jobQueue';
import { openProjectDatabase, resolveProjectDatabasePath } from '../../db/src/database';
import { SqliteProjectRepository } from '../../db/src/repositories/projectRepository';
import { EventBus } from './eventBus';
import { LocalModelInstaller } from './localModelInstaller';
import { ProjectService } from './projectService';
export type ServiceContainer = ReturnType<typeof createServiceContainer>;
export type ServiceContainerOptions = {
  databasePath?: string;
  userDataDir?: string;
};
export function createServiceContainer(options: ServiceContainerOptions = {}) {
  const plugins = new PluginRegistry();
  const databasePath = options.databasePath ?? (options.userDataDir ? resolveProjectDatabasePath(options.userDataDir) : ':memory:');
  const projectDatabase = openProjectDatabase(databasePath);
  const models = new LocalModelInstaller(plugins);
  return {
    assets: new InMemoryAssetStore(),
    plugins,
    projects: new ProjectService(new SqliteProjectRepository(projectDatabase)),
    models,
    jobs: new InMemoryJobQueue(),
    events: new EventBus()
  };
}
