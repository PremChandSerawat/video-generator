import type { PropsWithChildren } from 'react';

export function StudioShell({ children }: PropsWithChildren) {
  return (
    <main className="app-shell">
      <aside className="left-rail" aria-label="Studio brand">
        <div className="brand-block">
          <span className="brand-mark">LV</span>
        </div>
      </aside>
      <section className="studio-main">{children}</section>
    </main>
  );
}
