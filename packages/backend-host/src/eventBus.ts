import type { AppEvent, EventHandler } from '../../shared/src/events';
export class EventBus { private readonly handlers = new Set<EventHandler>(); publish(event: AppEvent): void { for (const handler of this.handlers) handler(event); } subscribe(handler: EventHandler): () => void { this.handlers.add(handler); return () => this.handlers.delete(handler); } }
