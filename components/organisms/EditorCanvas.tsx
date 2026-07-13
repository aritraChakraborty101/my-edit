'use client';

import React from 'react';
import type { Content, JSONContent } from '@tiptap/core';
import dynamic from 'next/dynamic';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Superscript from '@tiptap/extension-superscript';
import Subscript from '@tiptap/extension-subscript';
import TextAlign from '@tiptap/extension-text-align';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Image from '@tiptap/extension-image';
import { AIBubbleMenu } from '../molecules/AIBubbleMenu';
import { EditorToolbar } from '../molecules/EditorToolbar';

const InlineSuggestionMenu = dynamic(
  () => import('../molecules/InlineSuggestionMenu').then((mod) => mod.InlineSuggestionMenu),
  { ssr: false }
);

interface EditorCanvasProps {
  initialContent?: Content;
  onContentChange?: (json: JSONContent, textLength: number, wordCount: number) => void;
}

export function EditorCanvas({ initialContent, onContentChange }: EditorCanvasProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: 'Start writing here…',
        emptyEditorClass: 'is-editor-empty',
      }),
      Underline,
      Highlight.configure({ multicolor: true }),
      Link.configure({ openOnClick: false }),
      Superscript,
      Subscript,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Image.configure({
        inline: false,
        allowBase64: false,
        HTMLAttributes: {
          class: 'editor-image',
        },
      }),
    ],
    content: initialContent || '',
    editorProps: {
      attributes: {
        class: 'focus:outline-none min-h-[800px]',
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
  });

  return (
    <div className="flex flex-col h-full w-full overflow-hidden">

      {/* Pinned toolbar */}
      <EditorToolbar editor={editor} />

      {/* Scrolling canvas area — like the gray behind a Google Doc */}
      <div
        className="flex-1 overflow-y-auto flex justify-center px-6 py-10"
        style={{ background: 'var(--color-bg-canvas)' }}
      >
        {/* Paper card */}
        <div
          className="tiptap-editor w-full max-w-[800px] min-h-[1056px] rounded-sm px-16 py-16"
          style={{
            background: 'var(--color-bg-paper)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.08), 0 8px 30px rgba(0,0,0,0.06)',
            border: '1px solid var(--color-border)',
          }}
        >
          <AIBubbleMenu editor={editor} />
          <InlineSuggestionMenu editor={editor} />
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}