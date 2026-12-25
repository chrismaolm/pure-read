/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect } from 'react';
import { InitialPrompt } from './components/InitialPrompt';
import { EditorComponent } from './components/EditorComponent';
import { generateInitialDraft } from './lib/gemini';
import { Trash2, Search, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';

export interface Note {
  id: string;
  quote: string;
  content: string;
  createdAt: number;
}

export interface DocHistory {
  id: string;
  title: string;
  content: string;
  notes?: Note[];
  updatedAt: number;
}

export default function App() {
  const [history, setHistory] = useState<DocHistory[]>(() => {
    const saved = localStorage.getItem('lumea_history');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [currentDocId, setCurrentDocId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768 && !isSidebarOpen) {
        setIsSidebarOpen(true);
      } else if (window.innerWidth < 768 && isSidebarOpen) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isSidebarOpen]);

  useEffect(() => {
    localStorage.setItem('lumea_history', JSON.stringify(history));
  }, [history]);

  const currentDoc = history.find(d => d.id === currentDocId) || null;

  const handleInitialSubmit = async (prompt: string, files: { data: string; mimeType: string; name: string }[]) => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const generatedContent = await generateInitialDraft(prompt, files);
      const escapeHtml = (text: string) =>
        text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');

      // Ensure we format as HTML for tiptap
      const paragraphs = generatedContent
        .split(/\n\s*\n/)
        .map(p => p.trim())
        .filter(Boolean);
      const formattedContent = (paragraphs.length > 0 ? paragraphs : [generatedContent.trim()])
        .map(p => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
        .join('');
        
      const newDoc: DocHistory = {
        id: Date.now().toString(),
        title: '', // Untitled Draft
        content: formattedContent,
        updatedAt: Date.now(),
      };
      
      setHistory(prev => [newDoc, ...prev]);
      setCurrentDocId(newDoc.id);
    } catch (e) {
      console.error("Failed to generate initial draft", e);
      const message = e instanceof Error ? e.message : "Failed to generate draft. Please try again.";
      setErrorMessage(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEditorUpdate = (updates: { title?: string; content?: string; notes?: Note[] }) => {
    if (!currentDocId) return;
    setHistory(prev => prev.map(doc => 
      doc.id === currentDocId ? { ...doc, ...updates, updatedAt: Date.now() } : doc
    ));
  };

  const deleteDoc = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setHistory(prev => prev.filter(d => d.id !== id));
    if (currentDocId === id) {
      setCurrentDocId(null);
    }
  };

  const filteredHistory = history.filter(doc => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    const titleMatch = (doc.title || 'Untitled Draft').toLowerCase().includes(query);
    const contentMatch = (doc.content || '').replace(/<[^>]*>?/gm, '').toLowerCase().includes(query);
    const notesMatch = doc.notes?.some(note => note.content.toLowerCase().includes(query) || note.quote.toLowerCase().includes(query));
    return titleMatch || contentMatch || notesMatch;
  });

  return (
    <div className="flex h-screen bg-black/10 backdrop-blur-3xl text-ink font-sans overflow-hidden">
      
      {/* Sidebar matching Editorial Aesthetic */}
      <aside className={`fixed md:relative shrink-0 border-r border-white/10 flex flex-col gap-6 bg-black/40 md:bg-white/5 backdrop-blur-3xl md:backdrop-blur-xl z-40 h-full transition-all duration-300 ease-in-out ${isSidebarOpen ? 'w-[240px] translate-x-0 p-5 pt-6 pointer-events-auto' : 'w-[240px] -translate-x-full md:w-0 md:translate-x-0 md:p-0 md:pt-6 md:opacity-0 md:border-none pointer-events-none'}`}>
        <div className="flex items-end justify-between h-[32px] shrink-0">
          <button 
            onClick={() => {
              setCurrentDocId(null);
              if (window.innerWidth < 768) setIsSidebarOpen(false);
            }}
            className="font-serif italic text-[24px] font-[700] tracking-[-1px] text-ink text-left border-none bg-transparent hover:opacity-80 transition-opacity p-0 m-0 cursor-pointer w-fit leading-[24px] flex items-end"
            title="New Draft"
          >
            Arcane
          </button>
          
          <button 
            onClick={() => setIsSidebarOpen(false)} 
            className="text-muted hover:text-ink p-1 pb-0 bg-transparent border-none cursor-pointer flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity"
            title="Close Sidebar"
          >
            <span className="md:hidden"><X className="w-5 h-5" /></span>
            <span className="hidden md:block"><PanelLeftClose className="w-5 h-5" /></span>
          </button>
        </div>

        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-muted absolute left-2 opacity-60" />
          <input
            type="text"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white/5 backdrop-blur-xl hover:bg-white/10 focus:bg-white/10 border border-transparent focus:border-white/20 rounded-[8px] py-1.5 pl-7 pr-2 text-[12px] font-sans text-ink placeholder:text-muted/50 outline-none transition-all shadow-sm"
          />
        </div>
        
        <div className="flex flex-col gap-3 flex-1 overflow-y-auto custom-scrollbar pr-2 mt-4">
          <div className="text-[10px] uppercase tracking-[1px] text-muted font-[600] mb-2">Recent Drafts</div>
          {filteredHistory.length === 0 ? (
            <div className="text-[12px] text-muted/70 italic">
              {searchQuery ? "No matches found." : "No history yet."}
            </div>
          ) : (
            [...filteredHistory].sort((a, b) => b.updatedAt - a.updatedAt).map(doc => (
              <div key={doc.id} className="group relative flex items-center justify-between">
                <button 
                  onClick={() => {
                    setCurrentDocId(doc.id);
                    if (window.innerWidth < 768) setIsSidebarOpen(false);
                  }}
                  className={`text-[13px] truncate flex-1 text-left ${currentDocId === doc.id ? 'font-[600] text-ink opacity-100' : 'text-ink opacity-70 hover:opacity-100'} transition-opacity`}
                  title={doc.title || 'Untitled Draft'}
                >
                  {doc.title || 'Untitled Draft'}
                </button>

                <button 
                  onClick={(e) => deleteDoc(doc.id, e)} 
                  className="opacity-0 group-hover:opacity-100 text-[#ef4444] hover:text-[#dc2626] p-1 ml-2 transition-opacity"
                  title="Delete Draft"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 md:hidden" 
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <main className="flex-1 flex flex-col items-center w-full relative overflow-hidden bg-white/5">
        {/* Toggle Button for Sidebar */}
        <div className={`absolute top-6 left-5 z-50 transition-opacity duration-300 ${!isSidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
           <button 
             onClick={() => setIsSidebarOpen(true)}
             className="p-1 pb-0 rounded-lg bg-transparent text-muted hover:text-ink transition-all border-none flex items-center justify-center cursor-pointer"
             title="Open Sidebar"
           >
             <PanelLeftOpen className="w-5 h-5 opacity-70 hover:opacity-100" />
           </button>
        </div>

        {/* Adjust px to respect toggle button on mobile/desktop when closed */}
        <div className={`w-full h-full max-w-7xl mx-auto flex flex-col py-0 px-4 transition-all duration-300 md:px-8 ${!isSidebarOpen ? 'pl-14 md:pl-16' : ''}`}>
          {currentDoc === null ? (
            <div className="pt-12">
              <InitialPrompt
                onSubmit={handleInitialSubmit}
                isLoading={isGenerating}
                error={errorMessage}
                onDismissError={() => setErrorMessage(null)}
              />
            </div>
          ) : (
            <EditorComponent 
              key={currentDoc.id} // forces recreation on switch, preserving isolate state
              docId={currentDoc.id}
              title={currentDoc.title}
              initialContent={currentDoc.content} 
              initialNotes={currentDoc.notes || []}
              onUpdate={handleEditorUpdate} 
            />
          )}
        </div>
      </main>
    </div>
  );
}
