import React from 'react';

interface MainEditorLayoutProps {
  sidebar: React.ReactNode;
  editor: React.ReactNode;
  statusBar: React.ReactNode;
}

export function MainEditorLayout({ sidebar, editor, statusBar }: MainEditorLayoutProps) {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#0d0d0f]">

      {/* ── LEFT SIDEBAR ── */}
      <aside className="w-60 flex-shrink-0 flex flex-col border-r border-white/[0.07] bg-[#131316]">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-4 py-5 border-b border-white/[0.07]">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-sm shadow-[0_0_12px_rgba(124,106,255,0.4)] flex-shrink-0">
            ✏️
          </div>
          <span className="text-[15px] font-semibold text-white/90 tracking-tight">MyEdit</span>
        </div>

        {/* Sidebar content */}
        <div className="flex-1 overflow-y-auto">
          {sidebar}
        </div>
      </aside>

      {/* ── MAIN AREA ── */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#0d0d0f]">

        {/* Editor fills remaining space */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {editor}
        </div>

        {/* ── STATUS BAR ── */}
        <footer className="h-10 flex-shrink-0 flex items-center justify-between px-5 border-t border-white/[0.07] bg-[#131316]">
          {statusBar}
        </footer>

      </main>
    </div>
  );
}