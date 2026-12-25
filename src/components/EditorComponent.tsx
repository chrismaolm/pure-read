import React, { useState, useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Mark, mergeAttributes } from '@tiptap/core';
import { PenLine, Trash2, PenOff, Eraser, CheckCircle2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { Note } from '../App';

export const AnnotationMark = Mark.create({
  name: 'annotation',
  inclusive: false,
  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: element => element.getAttribute('data-note-id'),
        renderHTML: attributes => {
          if (!attributes.id) return {};
          return { 'data-note-id': attributes.id };
        },
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-note-id]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { class: 'bg-[#55605d]/40 text-inherit rounded-[3px] px-0.5 transition-colors hover:bg-[#55605d]/60 leading-normal box-decoration-clone' }), 0];
  },
});

interface EditorProps {
  docId: string;
  title: string;
  initialContent: string;
  initialNotes?: Note[];
  onUpdate: (updates: { title?: string; content?: string; notes?: Note[] }) => void;
}

function NoteItem({ note, handleUpdateNote, handleDeleteNote }: { note: Note; handleUpdateNote: (id: string, text: string) => void; handleDeleteNote: (id: string) => void }) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -10 }}
      className="group relative flex flex-col font-sans mb-8"
    >
      <div className="pl-3 border-l-[2px] border-accent/20 hover:border-accent/50 transition-colors duration-300">
        
        {/* Quote Context */}
        <p className="text-[14px] text-muted/70 italic font-serif leading-relaxed line-clamp-3 mb-2.5 selection:bg-accent/20 cursor-default pr-6">
          "{note.quote}"
        </p>
        
        {/* Note Input */}
        <div className={cn(
          "transition-all duration-300",
          isFocused ? "bg-white/5 backdrop-blur-xl rounded-[6px] -ml-2.5 -mr-1 px-2.5 py-2 shadow-inner shadow-black/20 ring-1 ring-white/10" : ""
        )}>
          <textarea
            value={note.content}
            onChange={(e) => handleUpdateNote(note.id, e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder="Add a note..."
            className="w-full bg-transparent border-none text-[14.5px] text-ink/90 min-h-[30px] outline-none placeholder:text-muted/40 resize-none leading-relaxed overflow-hidden"
            rows={isFocused || note.content.split('\n').length > 1 ? Math.max(2, note.content.split('\n').length) : 1}
            autoFocus={!note.content}
          />
        </div>
      </div>
      
      {/* Absolute delete button - subtle */}
      <button
        onClick={() => handleDeleteNote(note.id)}
        className="absolute right-0 top-[-2px] opacity-0 group-hover:opacity-100 text-muted/40 hover:text-red-400 p-1.5 transition-all duration-200 bg-black/40 backdrop-blur-md rounded-md"
        title="Delete note"
      >
        <Trash2 className="w-[14px] h-[14px]" />
      </button>
    </motion.div>
  );
}

export function EditorComponent({ docId, title, initialContent, initialNotes = [], onUpdate }: EditorProps) {
  const [notes, setNotes] = useState<Note[]>(initialNotes);
  
  // Local state for the title input
  const [localTitle, setLocalTitle] = useState(title || '');

  // Ref to hold the latest document text to debounce analysis
  const textRef = useRef(initialContent);
  const notesEndRef = useRef<HTMLDivElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: 'Start writing...',
      }),
      AnnotationMark,
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: 'prose focus:outline-none min-h-[60vh]',
      },
    },
    onUpdate: ({ editor }) => {
      textRef.current = editor.getText();
      onUpdate({ content: editor.getHTML() });
    },
  });

  // Sync title prop logic and reset editor content strictly when switching documents
  useEffect(() => {
    setLocalTitle(title || '');
    setNotes(initialNotes);
    if (editor) {
      editor.commands.setContent(initialContent);
      textRef.current = editor.getText();
    }
  }, [docId, editor]); // specifically tie the reset to docId changing

  const handleAddNote = () => {
    if (!editor) return;
    
    const { from, to } = editor.state.selection;
    if (from === to) return;
    
    const quote = editor.state.doc.textBetween(from, to, ' ');
    if (!quote.trim()) return;

    const id = Date.now().toString();
    
    // Add mark, do not focus the editor so we don't steal focus from the Note input
    editor.chain().setMark('annotation', { id }).setTextSelection(to).run();
    
    const newNote: Note = {
      id,
      quote,
      content: '',
      createdAt: Date.now()
    };
    
    setNotes(prev => [...prev, newNote]);
    onUpdate({ notes: [...notes, newNote] });
    
    // Auto scroll to bottom
    setTimeout(() => {
      notesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };
  
  const handleUpdateNote = (id: string, content: string) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, content } : n));
    onUpdate({ notes: notes.map(n => n.id === id ? { ...n, content } : n) });
  };
  
  const handleDeleteNote = (id: string) => {
    setNotes(prev => prev.filter(n => n.id !== id));
    onUpdate({ notes: notes.filter(n => n.id !== id) });
    
    // Clean up mark in editor
    if (editor) {
      let tr = editor.state.tr;
      editor.state.doc.descendants((node, pos) => {
        if (node.marks) {
          node.marks.forEach(mark => {
            if (mark.type.name === 'annotation' && mark.attrs.id === id) {
              tr = tr.removeMark(pos, pos + node.nodeSize, mark.type);
            }
          });
        }
      });
      // Important trick to dispatch and avoid destroying focus if it has it
      editor.view.dispatch(tr);
    }
  };

  return (
    <div className="w-full h-full max-w-7xl mx-auto flex flex-col md:flex-row gap-0 md:gap-8 lg:gap-12 pt-0 pb-0 md:pb-8 px-0 overflow-hidden">
      {/* Editor Main Area */}
      <div className="flex-1 h-full max-w-[85ch] mx-auto w-full relative pt-6 overflow-y-auto scrollbar-hide px-4 md:px-0">
        <input 
          type="text" 
          value={localTitle}
          onChange={(e) => {
            setLocalTitle(e.target.value);
            onUpdate({ title: e.target.value });
          }}
          className="font-sans text-[28px] font-[600] tracking-tight border-none bg-transparent w-full outline-none mb-8 text-ink placeholder:text-muted/40"
          placeholder="Title of your piece..."
        />
        {editor && (
          <BubbleMenu 
            editor={editor} 
            className="flex items-center gap-1 bg-black/60 backdrop-blur-xl px-2 py-1.5 rounded-[12px] shadow-2xl shadow-black/80 border border-white/10"
          >
            {editor.isActive('annotation') ? (
              <button
                 onMouseDown={(e) => e.preventDefault()}
                 onClick={() => {
                   const id = editor.getAttributes('annotation').id;
                   if (id) handleDeleteNote(id);
                 }}
                 className="p-2 text-red-400 hover:text-red-300 transition-colors border-none bg-transparent flex items-center justify-center rounded-[8px] hover:bg-white/5"
                 title="Remove highlight & note"
              >
                <PenOff className="w-4 h-4" />
              </button>
            ) : (
              <button
                 onMouseDown={(e) => e.preventDefault()}
                 onClick={handleAddNote}
                 className="p-2 text-muted hover:text-accent transition-colors disabled:opacity-50 border-none bg-transparent flex items-center justify-center rounded-[8px] hover:bg-white/5"
                 title="Highlight and add note"
              >
                <PenLine className="w-4 h-4" />
              </button>
            )}

            <div className="w-[1px] h-4 bg-border mx-1 opacity-50"></div>

            <button
               onMouseDown={(e) => e.preventDefault()}
               onClick={() => {
                 editor.chain().focus().deleteSelection().run();
               }}
               className="p-2 text-muted hover:text-red-400 transition-colors border-none bg-transparent flex items-center justify-center rounded-[8px] hover:bg-white/5"
               title="Delete selected text"
            >
              <Eraser className="w-4 h-4" />
            </button>
          </BubbleMenu>
        )}
        <EditorContent editor={editor} />
      </div>

      {/* Notes Sidebar */}
      <div className="w-full md:w-80 lg:w-96 shrink-0 flex flex-col gap-4 md:gap-6 mt-4 md:mt-0 pt-4 md:pt-6 h-[40vh] md:h-full overflow-hidden pb-4 md:pb-10 bg-white/5 md:bg-transparent border-t border-white/10 md:border-none px-4 md:px-0 rounded-t-[24px] md:rounded-none z-10 shadow-[0_-10px_40px_rgba(0,0,0,0.3)] md:shadow-none">
        <div className="flex items-center justify-between shrink-0">
          <h3 className="font-sans flex items-center text-muted/60 font-[500] text-[15px] tracking-wide h-[32px] leading-none m-0">
            Marginalia
          </h3>
        </div>
        
        <div className="flex-1 overflow-y-auto scrollbar-hide pr-2 space-y-2 pb-20">
          <AnimatePresence>
            {notes.length === 0 ? (
              <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }}
                className="text-center p-6 bg-white/5 backdrop-blur-xl border border-white/10 rounded-[12px] mt-2 shadow-sm"
              >
                <PenLine className="w-6 h-6 mx-auto mb-3 text-muted" opacity={0.5} />
                <p className="text-[13px] text-muted leading-relaxed font-sans mt-2">
                  write something
                </p>
              </motion.div>
            ) : (
              notes.map((note) => (
                <NoteItem 
                  key={note.id}
                  note={note}
                  handleUpdateNote={handleUpdateNote}
                  handleDeleteNote={handleDeleteNote}
                />
              ))
            )}
          </AnimatePresence>
          <div ref={notesEndRef} />
        </div>
      </div>
    </div>
  );
}
