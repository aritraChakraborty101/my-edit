'use client';

import React from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { AIBubbleMenu } from '../molecules/AIBubbleMenu';
import { EditorToolbar } from '../molecules/EditorToolbar';

interface EditorCanvasProps {
  initialContent?: any;
  onContentChange?: (json: any, textLength: number, wordCount: number) => void;
}

export function EditorCanvas({ initialContent, onContentChange }: EditorCanvasProps) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: 'Start writing here…',
        emptyEditorClass: 'is-editor-empty',
      }),
    ],
    content: initialContent || '',
    editorProps: {
      attributes: {
        class: 'prose prose-invert prose-lg max-w-none focus:outline-none min-h-[80vh]',
      },
    },
    onUpdate: ({ editor }) => {
      if (onContentChange) {
        const json  = editor.getJSON();
        const text  = editor.getText();
        const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
        onContentChange(json, text.length, words);
      }
    },
    immediatelyRender: true,
  });

  return (
    <div className="flex flex-col h-full w-full bg-[#111113]">

      {/* ── Toolbar pinned at top, full width ── */}
      <EditorToolbar editor={editor} />

      {/* ── Scrollable editor area ── */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-8 py-10">
          <AIBubbleMenu editor={editor} />
          <EditorContent editor={editor} />
        </div>
      </div>

    </div>
  );
}