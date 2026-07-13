import React from 'react';

interface MainEditorLayoutProps {
  sidebar: React.ReactNode;
  editor: React.ReactNode;
  statusBar: React.ReactNode;
}

export function MainEditorLayout({ sidebar, editor, statusBar }: MainEditorLayoutProps) {
  return (
    <div
      className="flex h-screen w-full overflow-hidden"
      style={{ background: 'var(--color-bg-base)' }}
    >
      {/* ── LEFT SIDEBAR ── */}
      <aside
        className="w-60 flex-shrink-0 flex flex-col overflow-hidden"
        style={{
          background: 'var(--color-bg-surface)',
          borderRight: '1px solid var(--color-border)',
        }}
      >
        {/* Brand */}
        <div
          className="flex items-center gap-2.5 px-4 py-4"
          style={{ borderBottom: '1px solid var(--color-border)' }}
        >
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-sm flex-shrink-0 shadow-lg">
            ✏️
          </div>
          <span
            className="text-[15px] font-semibold tracking-tight"
            style={{ color: 'var(--color-text-primary)' }}
          >MyEdit</span>
        </div>

        {/* Sidebar content */}
        <div className="flex-1 overflow-y-auto">
          {sidebar}
        </div>
      </aside>

      {/* ── MAIN AREA ── */}
      <main className="flex-1 flex flex-col min-w-0">

        {/* Editor fills remaining space */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {editor}
        </div>

        {/* ── STATUS BAR ── */}
        <footer
          className="h-9 flex-shrink-0 flex items-center justify-between px-5"
          style={{
            background: 'var(--color-bg-surface)',
            borderTop: '1px solid var(--color-border)',
          }}
        >
          {statusBar}
        </footer>

      </main>
    </div>
  );
}