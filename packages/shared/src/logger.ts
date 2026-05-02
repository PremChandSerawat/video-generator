export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogRecord = { level: LogLevel; message: string; traceId?: string; at: string };
export function createLogRecord(level: LogLevel, message: string, traceId?: string): LogRecord { return { level, message, traceId, at: new Date().toISOString() }; }
