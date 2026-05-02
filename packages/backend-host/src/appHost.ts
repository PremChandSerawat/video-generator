import { createServiceContainer, type ServiceContainer } from './serviceContainer';
import { CompanionServer } from './companionServer';
import path from 'node:path';

export type AppHostOptions = {
  databasePath?: string;
  resolveModelTemplatePath?: (templateId: string) => string;
  userDataDir?: string;
};

export class AppHost {
  readonly services: ServiceContainer;
  private readonly companion: CompanionServer;

  constructor(options: AppHostOptions = {}, services = createServiceContainer({ databasePath: options.databasePath, userDataDir: options.userDataDir })) {
    this.services = services;
    this.companion = new CompanionServer(this.services, {
      resolveModelTemplatePath: options.resolveModelTemplatePath ?? ((templateId) => path.resolve('plugins', 'models', templateId))
    });
  }

  async start(): Promise<void> {
    let companionMessage = 'Local companion unavailable.';
    try {
      await this.companion.start();
      companionMessage = `Local companion listening on 127.0.0.1:${this.companion.port}.`;
    } catch (error) {
      companionMessage = `Local companion unavailable: ${error instanceof Error ? error.message : 'startup failed'}`;
    }
    this.services.events.publish({
      type: 'job.progress',
      jobId: 'host',
      stage: 'startup',
      progress: 1,
      message: `Legacy TypeScript host started. ${companionMessage}`
    });
  }

  async stop(): Promise<void> {
    await this.companion.stop();
    this.services.events.publish({ type: 'job.completed', jobId: 'host' });
  }
}
