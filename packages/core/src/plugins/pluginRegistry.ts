import type { ModelPlugin } from './modelPlugin';
export class PluginRegistry {
  private readonly plugins = new Map<string, ModelPlugin>();
  install(plugin: ModelPlugin): void { this.plugins.set(plugin.manifest.id, plugin); }
  resolve(id: string): ModelPlugin { const plugin = this.plugins.get(id); if (!plugin) throw new Error(`Model plugin not installed: ${id}`); return plugin; }
  list(): ModelPlugin[] { return [...this.plugins.values()]; }
}
