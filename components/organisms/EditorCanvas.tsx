'use client';

import React from 'react';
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
      // 2. Register them in the editor
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Placeholder.configure({
        placeholder: 'Type here to start your document...',
        emptyEditorClass: 'is-editor-empty before:text-stone-500',
      }),
    ],
    content: initialContent || '',
    
    editorProps: {
      attributes: {
        // 3. THE FIX: Added `prose-invert` so bullets/text adapt to the dark paper!
        class: 'prose prose-invert prose-stone prose-lg max-w-none focus:outline-none min-h-[800px]',
      },
    },
    
    onUpdate: ({ editor }) => {
      if (onContentChange) {
        const json = editor.getJSON();
        const text = editor.getText();
        const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
        onContentChange(json, text.length, words);
      }
    },
  });

  return (
    // 1. The outer container
    <div className="flex flex-col h-full w-full overflow-hidden">
      
      {/* 2. The pinned toolbar */}
      <EditorToolbar editor={editor} />
      
      {/* 3. THE FIX: We added 'flex' and 'justify-center' to this exact line */}
      <div className="flex-1 overflow-y-auto w-full bg-[#0a0a0a] py-12 flex justify-center">
        
        {/* 4. The Google Doc Paper */}
        <div className="w-full max-w-[816px] min-h-[1056px] bg-[#171717] shadow-2xl border border-stone-800 px-16 py-20 rounded-sm">
          <AIBubbleMenu editor={editor} />
          <EditorContent editor={editor} />
        </div>

      </div>
    </div>
  );
}