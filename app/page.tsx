'use client';

import { useState } from 'react';
import { MainEditorLayout } from '../components/templates/MainEditorLayout';
import { MetricBadge } from '../components/atoms/MetricBadge';
import { StatusIndicator } from '../components/atoms/StatusIndicator';
import { EditorCanvas } from '../components/organisms/EditorCanvas';

const mockFiles = [
  { name: 'Introduction.md'  },
  { name: 'Chapter 1.md'     },
  { name: 'Research Notes.md'},
  { name: 'Draft v2.md'      },
];

export default function Home() {
  const [wordCount, setWordCount]   = useState(0);
  const [charCount, setCharCount]   = useState(0);
  const [syncStatus, setSyncStatus] = useState<'typing' | 'saving' | 'saved'>('saved');
  const [activeFile, setActiveFile] = useState('Introduction.md');

  const handleContentChange = (_json: any, textLength: number, words: number) => {
    setCharCount(textLength);
    setWordCount(words);
    setSyncStatus('typing');
    setTimeout(() => setSyncStatus('saving'), 1000);
    setTimeout(() => setSyncStatus('saved'), 2200);
  };

  const Sidebar = (
    <div className="p-2">
      {/* Section label */}
      <p className="text-[10px] font-semibold uppercase tracking-[0.07em] text-white/25 px-2 py-3">
        Documents
      </p>

      {/* File list */}
      {mockFiles.map((file) => {
        const isActive = activeFile === file.name;
        return (
          <button
            key={file.name}
            onClick={() => setActiveFile(file.name)}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] text-left transition-all duration-150 cursor-pointer
              ${isActive
                ? 'bg-violet-500/10 text-white font-medium'
                : 'text-white/50 hover:bg-white/5 hover:text-white/80 font-normal'
              }`}
          >
            <span className="text-[11px] opacity-50">📄</span>
            <span className="flex-1 truncate">{file.name}</span>
            {isActive && (
              <span className="w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0" />
            )}
          </button>
        );
      })}

      {/* New document button */}
      <button className="w-full flex items-center gap-2 px-2.5 py-2 mt-2 rounded-lg text-[12px] text-white/25 border border-dashed border-white/10 hover:border-white/20 hover:text-white/40 transition-all duration-150 cursor-pointer">
        <span>＋</span>
        <span>New document</span>
      </button>
    </div>
  );

  const ActiveEditor = (
    <div className="w-full h-full py-12">
      <EditorCanvas onContentChange={handleContentChange} />
    </div>
  );

  const StatusBar = (
    <>
      <div className="flex items-center gap-2">
        <MetricBadge label="Words" value={wordCount} />
        <MetricBadge label="Chars" value={charCount} />
      </div>
      <StatusIndicator status={syncStatus} />
    </>
  );

  return (
    <MainEditorLayout
      sidebar={Sidebar}
      editor={ActiveEditor}
      statusBar={StatusBar}
    />
  );
}