import React, { useState, useEffect, useRef } from 'react';
import { Bot, BookOpen, Save, Share2, ChevronLeft, Wifi, WifiOff, GraduationCap, Book, FileQuestion, Layers, PenTool, StickyNote, Plus, Upload, FileText, Image as ImageIcon, FileSpreadsheet, File, CheckCircle, AlertCircle, Shield, User, X, Eye, Search } from 'lucide-react';
import { Subject, StudyNote, ViewState, StudyType, UploadedFile, FileType } from './types';
import { generateStudyMaterial } from './services/geminiService';
import { Button } from './components/Button';
import { NoteCard } from './components/NoteCard';
import { BottomNav } from './components/BottomNav';

const App: React.FC = () => {
  // State
  const [activeTab, setActiveTab] = useState<ViewState>('home');
  const [isAdminMode, setIsAdminMode] = useState<boolean>(false); // Admin Toggle State
  const [savedNotes, setSavedNotes] = useState<StudyNote[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  
  // Search State
  const [librarySearchQuery, setLibrarySearchQuery] = useState('');

  // Toast State
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  
  // Context State
  const [selectedStandard, setSelectedStandard] = useState<number | null>(null);
  const [homeView, setHomeView] = useState<'standards' | 'subjects' | 'resources' | 'chapters' | 'chapter-detail'>('standards');
  
  // Chapter State
  const [chapterCount, setChapterCount] = useState<number>(10);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);

  // Generation State
  const [topic, setTopic] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<Subject>(Subject.GENERAL);
  const [selectedType, setSelectedType] = useState<StudyType>('notes');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<string | null>(null);
  
  // Viewing State
  const [viewingNote, setViewingNote] = useState<StudyNote | null>(null);
  const [viewingFile, setViewingFile] = useState<UploadedFile | null>(null);

  // Load data from local storage on mount
  useEffect(() => {
    const loadedNotes = localStorage.getItem('eduMate_notes');
    if (loadedNotes) setSavedNotes(JSON.parse(loadedNotes));

    const loadedFiles = localStorage.getItem('eduMate_files');
    if (loadedFiles) setUploadedFiles(JSON.parse(loadedFiles));
    
    const savedStd = localStorage.getItem('eduMate_standard');
    if (savedStd) setSelectedStandard(parseInt(savedStd));

    const savedAdmin = localStorage.getItem('eduMate_isAdmin');
    if (savedAdmin) setIsAdminMode(savedAdmin === 'true');

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Save to local storage
  useEffect(() => {
    localStorage.setItem('eduMate_notes', JSON.stringify(savedNotes));
  }, [savedNotes]);

  useEffect(() => {
    localStorage.setItem('eduMate_files', JSON.stringify(uploadedFiles));
  }, [uploadedFiles]);

  useEffect(() => {
    localStorage.setItem('eduMate_isAdmin', isAdminMode.toString());
  }, [isAdminMode]);

  // Reset home view when tab changes
  useEffect(() => {
    if (activeTab === 'home') {
       if (!selectedStandard) {
         setHomeView('standards');
       }
    }
  }, [activeTab, selectedStandard]);

  // --- Handlers ---

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleStandardSelect = (std: number) => {
    setSelectedStandard(std);
    localStorage.setItem('eduMate_standard', std.toString());
    setHomeView('subjects');
  };

  const handleSubjectSelect = (subj: Subject) => {
    setSelectedSubject(subj);
    setHomeView('resources');
  };
  
  const handleResourceSelect = (type: StudyType) => {
    setSelectedType(type);
    setHomeView('chapters');
    // Reset chapter count or load from storage if we were persisting it per subject
    // For now we keep it global or dynamic
  };

  const handleChapterSelect = (chapter: number) => {
    setSelectedChapter(chapter);
    setHomeView('chapter-detail');
  };

  const handleHomeBack = () => {
    if (homeView === 'chapter-detail') setHomeView('chapters');
    else if (homeView === 'chapters') setHomeView('resources');
    else if (homeView === 'resources') setHomeView('subjects');
    else if (homeView === 'subjects') setHomeView('standards');
  };

  const handleAddChapter = () => {
    if (isAdminMode) {
      setChapterCount(prev => prev + 1);
      showToast("Chapter added successfully!");
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, fileType: FileType) => {
    const file = e.target.files?.[0];
    if (!file || !selectedStandard || !selectedChapter) return;

    // Check file size (limit to ~3MB for localStorage demo purposes)
    if (file.size > 3 * 1024 * 1024) {
        showToast("File too large for local demo (Max 3MB)", "error");
        e.target.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
        const content = event.target?.result as string;
        
        const newFile: UploadedFile = {
            id: Date.now().toString(),
            name: file.name,
            type: fileType,
            size: (file.size / 1024).toFixed(1) + ' KB',
            chapter: selectedChapter,
            subject: selectedSubject,
            standard: selectedStandard,
            resourceType: selectedType,
            date: Date.now(),
            content: content // Store Base64 content
        };

        setUploadedFiles(prev => [newFile, ...prev]);
        showToast(`Uploaded ${file.name} successfully!`, 'success');
    };
    reader.onerror = () => {
        showToast("Failed to read file", "error");
    };

    reader.readAsDataURL(file);
    // Clear input
    e.target.value = '';
  };
  
  const handleFileClick = (file: UploadedFile) => {
      if (file.content) {
          setViewingFile(file);
      } else {
          showToast("File content not available", "error");
      }
  };

  // --- Generation Logic ---

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    if (!isOnline) {
      showToast("Internet connection required", "error");
      return;
    }

    setIsGenerating(true);
    setGeneratedContent(null);
    try {
      const content = await generateStudyMaterial(
        topic, 
        selectedSubject, 
        selectedType, 
        selectedStandard || undefined
      );
      setGeneratedContent(content);
    } catch (error) {
      showToast("Failed to generate content", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const saveCurrentContent = () => {
    if (!generatedContent) return;
    
    const newNote: StudyNote = {
      id: Date.now().toString(),
      topic: topic,
      subject: selectedSubject,
      content: generatedContent,
      createdAt: Date.now(),
      type: selectedType,
      standard: selectedStandard || undefined,
      chapter: selectedChapter || undefined
    };

    setSavedNotes(prev => [newNote, ...prev]);
    setActiveTab('library');
    setGeneratedContent(null);
    setTopic('');
    showToast("Study note saved to Library", "success");
  };

  const deleteNote = (id: string) => {
    if (confirm("Are you sure you want to delete this study note?")) {
      setSavedNotes(prev => prev.filter(n => n.id !== id));
      if (viewingNote?.id === id) setViewingNote(null);
      showToast("Note deleted", "success");
    }
  };

  const deleteFile = (id: string) => {
    if (confirm("Remove this file?")) {
      setUploadedFiles(prev => prev.filter(f => f.id !== id));
      showToast("File removed", "success");
    }
  };

  // --- Helpers & Config ---

  const resourceTypes: {id: StudyType, label: string, icon: any, color: string}[] = [
    { id: 'textbook', label: 'Text Book', icon: Book, color: 'text-blue-600 bg-blue-50 border-blue-200' },
    { id: 'solutions', label: 'Solutions', icon: PenTool, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
    { id: 'notes', label: 'Notes', icon: StickyNote, color: 'text-amber-600 bg-amber-50 border-amber-200' },
    { id: 'paper', label: 'Question Papers', icon: FileQuestion, color: 'text-purple-600 bg-purple-50 border-purple-200' },
    { id: 'flashcards', label: 'Flash Cards', icon: Layers, color: 'text-pink-600 bg-pink-50 border-pink-200' },
  ];

  const getFileIcon = (type: FileType) => {
    switch(type) {
      case 'pdf': return <FileText className="text-red-500" size={24} />;
      case 'doc': return <FileText className="text-blue-500" size={24} />;
      case 'sheet': return <FileSpreadsheet className="text-green-500" size={24} />;
      case 'image': return <ImageIcon className="text-purple-500" size={24} />;
      default: return <File className="text-gray-500" size={24} />;
    }
  };

  // --- Views ---

  const renderHome = () => (
    <div className="p-6 space-y-6 pb-24 animate-fade-in">
      <header className="flex justify-between items-center sticky top-0 bg-slate-50 z-10 py-2">
        <div className="flex items-center gap-2">
          {homeView !== 'standards' && (
            <button 
              onClick={handleHomeBack}
              className="p-2 -ml-2 rounded-full text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">EduMate</h1>
            <p className="text-sm text-gray-500">
              {homeView === 'standards' && 'Select your Class'}
              {homeView === 'subjects' && `Standard ${selectedStandard} Subjects`}
              {homeView === 'resources' && `${selectedSubject}`}
              {(homeView === 'chapters' || homeView === 'chapter-detail') && (
                <span className="flex items-center gap-1">
                  {selectedSubject} <span className="text-gray-300">/</span> {resourceTypes.find(r => r.id === selectedType)?.label}
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
             {isAdminMode && (
                <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded text-[10px] font-bold uppercase border border-red-200">
                    Admin
                </span>
             )}
        </div>
      </header>

      {/* Standards View */}
      {homeView === 'standards' && (
        <div className="grid grid-cols-2 gap-4">
          {Array.from({ length: 10 }, (_, i) => 10 - i).map((std) => (
            <button
              key={std}
              onClick={() => handleStandardSelect(std)}
              className={`
                relative p-4 rounded-2xl shadow-sm border transition-all active:scale-95 flex flex-col items-center gap-2 group
                ${selectedStandard === std 
                  ? 'bg-indigo-50 border-indigo-500 ring-1 ring-indigo-500' 
                  : 'bg-white border-gray-100 hover:border-indigo-300 hover:shadow-md'
                }
              `}
            >
              <div className={`
                w-12 h-12 rounded-full flex items-center justify-center font-bold text-xl transition-colors
                ${selectedStandard === std
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'
                }
              `}>
                {std}
              </div>
              <span className={`font-medium ${selectedStandard === std ? 'text-indigo-700' : 'text-gray-700'}`}>
                Standard {std}
              </span>
              {selectedStandard === std && (
                <div className="absolute top-2 right-2 w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Subjects View */}
      {homeView === 'subjects' && (
        <div className="space-y-4 animate-fade-in">
          <div className="grid grid-cols-2 gap-3">
            {Object.values(Subject)
              .filter(s => s !== Subject.GENERAL)
              .map((sub) => (
              <button
                key={sub}
                onClick={() => handleSubjectSelect(sub)}
                className="p-4 bg-white border border-gray-100 shadow-sm rounded-xl text-left font-semibold text-gray-700 hover:border-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 transition-all active:scale-95 h-20 flex items-center"
              >
                {sub}
              </button>
            ))}
            <button
               onClick={() => handleSubjectSelect(Subject.GENERAL)}
               className="p-4 bg-slate-50 border border-slate-100 rounded-xl text-left font-semibold text-slate-600 hover:bg-slate-100 transition-all active:scale-95 h-20 flex items-center col-span-2"
            >
              General Knowledge
            </button>
          </div>
        </div>
      )}

      {/* Resources View */}
      {homeView === 'resources' && (
        <div className="space-y-4 animate-fade-in">
          <div className="grid grid-cols-1 gap-3">
            {resourceTypes.map((res) => {
              const Icon = res.icon;
              return (
                <button
                  key={res.id}
                  onClick={() => handleResourceSelect(res.id)}
                  className={`p-4 rounded-xl border flex items-center gap-4 transition-all active:scale-95 hover:shadow-md bg-white ${res.color.replace('bg-', 'hover:bg-opacity-10 ')} border-gray-100`}
                >
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center ${res.color}`}>
                    <Icon size={24} />
                  </div>
                  <div className="text-left">
                    <h3 className="font-bold text-gray-800">{res.label}</h3>
                    <p className="text-xs text-gray-500">Manage {res.label.toLowerCase()}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Chapters View */}
      {homeView === 'chapters' && (
        <div className="space-y-4 animate-fade-in">
          <div className="grid grid-cols-1 gap-2">
             {Array.from({ length: chapterCount }, (_, i) => i + 1).map((chapter) => (
                <button
                  key={chapter}
                  onClick={() => handleChapterSelect(chapter)}
                  className="p-4 bg-white border border-gray-100 rounded-xl flex items-center justify-between hover:border-indigo-500 hover:shadow-sm transition-all active:scale-95"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-sm font-bold">
                      {chapter}
                    </div>
                    <span className="font-semibold text-gray-700">Chapter {chapter}</span>
                  </div>
                  <ChevronLeft className="rotate-180 text-gray-400" size={20} />
                </button>
             ))}
             {isAdminMode && (
                <button
                  onClick={handleAddChapter}
                  className="p-3 border-2 border-dashed border-gray-200 rounded-xl text-gray-500 flex items-center justify-center gap-2 hover:bg-gray-50 hover:border-gray-300 transition-colors"
                >
                  <Plus size={20} />
                  Add Chapter
                </button>
             )}
          </div>
        </div>
      )}

      {/* Chapter Detail View */}
      {homeView === 'chapter-detail' && selectedChapter && (
        <div className="space-y-6 animate-fade-in">
          
          {/* Upload Section - RESTRICTED TO ADMIN */}
          {isAdminMode && (
            <section className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 border-l-4 border-l-red-400">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-gray-800 flex items-center gap-2">
                    <Upload size={18} className="text-indigo-600" />
                    Upload Materials
                    </h3>
                    <span className="text-[10px] bg-red-100 text-red-600 px-2 py-1 rounded font-bold uppercase tracking-wider">Admin Only</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                {[
                    { type: 'pdf', label: 'PDF', icon: FileText, accept: '.pdf' },
                    { type: 'doc', label: 'Doc', icon: FileText, accept: '.doc,.docx' },
                    { type: 'sheet', label: 'Sheet', icon: FileSpreadsheet, accept: '.xls,.xlsx,.csv' },
                    { type: 'image', label: 'Image', icon: ImageIcon, accept: 'image/*' },
                ].map((item) => (
                    <label key={item.type} className="flex flex-col items-center justify-center p-3 border border-gray-200 rounded-xl cursor-pointer hover:bg-gray-50 active:bg-gray-100 transition-colors">
                    <input 
                        type="file" 
                        className="hidden" 
                        accept={item.accept}
                        onChange={(e) => handleFileUpload(e, item.type as FileType)}
                    />
                    <item.icon className="text-gray-500 mb-1" size={20} />
                    <span className="text-xs font-medium text-gray-600">Add {item.label}</span>
                    </label>
                ))}
                </div>
            </section>
          )}

          {/* Uploaded Files List - VISIBLE TO USER AND ADMIN */}
          <section>
            <h3 className="font-bold text-gray-800 mb-3">Files & Resources</h3>
            <div className="space-y-3">
              {uploadedFiles
                .filter(f => f.standard === selectedStandard && f.subject === selectedSubject && f.resourceType === selectedType && f.chapter === selectedChapter)
                .length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-4 italic">No files uploaded yet.</p>
                ) : (
                  uploadedFiles
                    .filter(f => f.standard === selectedStandard && f.subject === selectedSubject && f.resourceType === selectedType && f.chapter === selectedChapter)
                    .map(file => (
                    <div 
                        key={file.id} 
                        className="group flex items-center justify-between p-3 bg-white border border-gray-100 rounded-xl animate-fade-in hover:border-indigo-300 transition-all cursor-pointer active:bg-gray-50 shadow-sm hover:shadow-md"
                        onClick={() => handleFileClick(file)}
                    >
                      <div className="flex items-center gap-4 overflow-hidden flex-1">
                        <div className="p-2 bg-gray-50 rounded-lg shrink-0">
                            {getFileIcon(file.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-gray-900 truncate mb-1">{file.name}</p>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                             <span className="font-medium bg-gray-100 px-1.5 py-0.5 rounded text-[10px] text-gray-600 uppercase tracking-wider">{file.type}</span>
                             <span className="text-gray-300">|</span>
                             <span className="font-medium">{file.size}</span>
                             <span className="text-gray-300">|</span>
                             <span>{new Date(file.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center pl-2">
                          {/* If in User mode (or even admin), show a view icon to indicate it is clickable */}
                          {!isAdminMode && <Eye size={18} className="text-gray-400 group-hover:text-indigo-500 transition-colors" />}
                          
                          {/* Delete - ADMIN ONLY */}
                          {isAdminMode && (
                            <button 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    deleteFile(file.id);
                                }} 
                                className="text-gray-400 hover:text-red-500 p-2 rounded-full hover:bg-red-50"
                            >
                                &times;
                            </button>
                          )}
                      </div>
                    </div>
                  ))
                )}
            </div>
          </section>

          {/* Generated Notes List for this Chapter */}
           <section>
            <h3 className="font-bold text-gray-800 mb-3">Saved Notes</h3>
             <div className="space-y-3">
              {savedNotes
                .filter(n => n.standard === selectedStandard && n.subject === selectedSubject && n.type === selectedType && n.topic.includes(`Chapter ${selectedChapter}`))
                .length === 0 ? (
                 <p className="text-sm text-gray-400 text-center py-2 italic">No notes saved yet.</p>
                ) : (
                 savedNotes
                   .filter(n => n.standard === selectedStandard && n.subject === selectedSubject && n.type === selectedType && n.topic.includes(`Chapter ${selectedChapter}`))
                   .map(note => (
                   <NoteCard key={note.id} note={note} onClick={setViewingNote} />
                 ))
                )}
             </div>
           </section>

        </div>
      )}

      {/* Library Preview (Only on Home Root) */}
      {homeView === 'standards' && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-gray-800">Recent Activity</h3>
            <button 
              onClick={() => setActiveTab('library')}
              className="text-indigo-600 text-sm font-medium"
            >
              View All
            </button>
          </div>
          {savedNotes.length === 0 ? (
            <div className="text-center py-8 bg-white rounded-2xl border border-dashed border-gray-200">
              <BookOpen className="mx-auto text-gray-300 mb-2" size={24} />
              <p className="text-gray-400 text-xs">No notes saved yet.</p>
            </div>
          ) : (
            savedNotes.slice(0, 3).map(note => (
              <NoteCard key={note.id} note={note} onClick={setViewingNote} />
            ))
          )}
        </div>
      )}
    </div>
  );

  const renderGenerate = () => {
    const handleGenerateBack = () => {
      if (generatedContent) {
        setGeneratedContent(null);
      } else {
        // If we came from a chapter detail, go back there
        if (homeView === 'chapter-detail') {
          setActiveTab('home');
        } else {
          setActiveTab('home');
        }
      }
    };

    return (
      <div className="p-6 pb-24 space-y-6 animate-fade-in h-full flex flex-col">
        <header>
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-2">
              <button 
                onClick={handleGenerateBack}
                className="p-2 -ml-2 rounded-full text-gray-600 hover:bg-gray-100 transition-colors"
              >
                <ChevronLeft size={24} />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Material Generator</h1>
                <p className="text-sm text-gray-500">Create new study materials</p>
              </div>
            </div>
            {selectedStandard && (
              <div className="bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                <GraduationCap size={14} />
                Std {selectedStandard}
              </div>
            )}
          </div>
        </header>

        {!generatedContent ? (
          <div className="space-y-4 flex-1">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
              <select 
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value as Subject)}
                className="w-full p-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              >
                {Object.values(Subject).map(sub => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
              <div className="grid grid-cols-2 gap-2">
                {resourceTypes.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedType(t.id)}
                    className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                      selectedType === t.id 
                        ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' 
                        : 'bg-white border border-gray-200 text-gray-600'
                    }`}
                  >
                     <t.icon size={16} />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Topic</label>
              <input 
                type="text" 
                placeholder="e.g. Chapter name, Question, or Topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>

            <div className="pt-4">
               <Button 
                fullWidth 
                onClick={handleGenerate} 
                isLoading={isGenerating}
                disabled={!topic || !isOnline}
              >
                <Bot size={20} />
                Generate {resourceTypes.find(r => r.id === selectedType)?.label}
              </Button>
              {!isOnline && (
                <p className="text-xs text-center text-orange-500 mt-2">
                  Internet required for generation.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col h-full">
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 flex-1 overflow-y-auto mb-4">
               <div className="prose prose-sm max-w-none text-gray-800 whitespace-pre-wrap">
                 {generatedContent}
               </div>
            </div>
            <div className="flex gap-3">
               <Button variant="secondary" onClick={() => setGeneratedContent(null)} fullWidth>
                 Cancel
               </Button>
               <Button onClick={saveCurrentContent} fullWidth>
                 <Save size={18} />
                 Save Note
               </Button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderLibrary = () => (
    <div className="p-6 pb-24 space-y-6 animate-fade-in">
       <header className="flex items-center gap-2">
         <button 
            onClick={() => setActiveTab('home')}
            className="p-2 -ml-2 rounded-full text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Library</h1>
            <p className="text-sm text-gray-500">Offline Access • {savedNotes.length} items</p>
          </div>
      </header>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
        <input
          type="text"
          placeholder="Search by topic, subject, or content..."
          value={librarySearchQuery}
          onChange={(e) => setLibrarySearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-shadow shadow-sm text-sm"
        />
      </div>

      <div className="space-y-4">
        {savedNotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-400">
            <BookOpen size={48} className="mb-4 opacity-50" />
            <p>Your library is empty.</p>
          </div>
        ) : (
          (() => {
             const filteredNotes = savedNotes.filter(note => {
               const query = librarySearchQuery.toLowerCase();
               return (
                 note.topic.toLowerCase().includes(query) ||
                 note.subject.toLowerCase().includes(query) ||
                 note.content.toLowerCase().includes(query)
               );
             });

             if (filteredNotes.length === 0) {
               return (
                 <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                   <Search size={48} className="mb-4 opacity-50" />
                   <p>No notes found matching "{librarySearchQuery}"</p>
                 </div>
               );
             }

             return filteredNotes.map(note => (
                <NoteCard 
                  key={note.id} 
                  note={note} 
                  onDelete={deleteNote}
                  onClick={setViewingNote}
                />
              ));
          })()
        )}
      </div>
    </div>
  );

  const renderSettings = () => (
    <div className="p-6 space-y-6 animate-fade-in">
       <header>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-sm text-gray-500">App preferences</p>
      </header>
      
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center justify-between">
         <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isAdminMode ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-600'}`}>
                {isAdminMode ? <Shield size={20} /> : <User size={20} />}
            </div>
            <div>
                <h3 className="font-bold text-gray-800">Admin Mode</h3>
                <p className="text-xs text-gray-500">Enable uploading and editing content</p>
            </div>
         </div>
         <button 
           onClick={() => setIsAdminMode(!isAdminMode)}
           className={`w-12 h-6 rounded-full transition-colors relative ${isAdminMode ? 'bg-indigo-600' : 'bg-gray-200'}`}
         >
            <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all shadow-sm ${isAdminMode ? 'left-7' : 'left-1'}`} />
         </button>
      </div>

      <div className="bg-indigo-50 rounded-2xl p-4 border border-indigo-100">
         <h3 className="font-bold text-indigo-900 text-sm mb-2">Current Mode: {isAdminMode ? 'Admin' : 'Student'}</h3>
         <p className="text-xs text-indigo-700 leading-relaxed">
            {isAdminMode 
              ? "You have full access to manage content. You can upload files, add chapters, and remove resources." 
              : "You are in Student view. You can browse chapters, view uploaded materials, and generate AI notes, but cannot modify the course structure."}
         </p>
      </div>
    </div>
  );

  const renderNoteDetail = () => {
    if (!viewingNote) return null;
    
    // Find icon for header
    const ResourceIcon = resourceTypes.find(r => r.id === viewingNote.type)?.icon || BookOpen;

    return (
      <div className="fixed inset-0 bg-white z-[60] overflow-y-auto animate-slide-up">
        <div className="sticky top-0 bg-white/90 backdrop-blur-md border-b border-gray-100 p-4 flex justify-between items-center">
          <button 
            onClick={() => setViewingNote(null)}
            className="p-2 -ml-2 text-gray-600 rounded-full hover:bg-gray-100"
          >
            <ChevronLeft size={24} />
          </button>
          <span className="font-semibold text-gray-800 text-sm uppercase tracking-wide">
            {viewingNote.subject}
          </span>
          <button className="p-2 -mr-2 text-gray-600 rounded-full hover:bg-gray-100">
            <Share2 size={20} />
          </button>
        </div>

        <div className="p-6 pb-24">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{viewingNote.topic}</h1>
          <div className="flex items-center gap-2 mb-6">
            <span className="bg-indigo-50 text-indigo-700 text-xs px-2 py-1 rounded-md font-medium capitalize flex items-center gap-1">
              <ResourceIcon size={12} />
              {resourceTypes.find(r => r.id === viewingNote.type)?.label || viewingNote.type}
            </span>
            <span className="text-gray-400 text-xs">
              {new Date(viewingNote.createdAt).toLocaleDateString()}
            </span>
          </div>

          <div className="prose prose-indigo max-w-none text-gray-700 whitespace-pre-wrap leading-relaxed">
            {viewingNote.content}
          </div>
        </div>
      </div>
    );
  };

  const renderFileViewer = () => {
    if (!viewingFile) return null;

    // Add toolbar=0 to PDF data URI to attempt to hide download controls
    const contentUrl = viewingFile.type === 'pdf' && viewingFile.content && !viewingFile.content.includes('#toolbar=0')
      ? `${viewingFile.content}#toolbar=0` 
      : viewingFile.content;

    return (
      <div className="fixed inset-0 bg-black z-[80] flex flex-col animate-scale-in" onContextMenu={(e) => e.preventDefault()}>
        {/* Header */}
        <div className="flex justify-between items-center p-4 bg-black/80 backdrop-blur-md text-white absolute top-0 left-0 right-0 z-10 shadow-lg">
           <button onClick={() => setViewingFile(null)} className="p-2 rounded-full hover:bg-white/20 transition-colors">
             <ChevronLeft size={24} />
           </button>
           <span className="font-medium truncate max-w-[200px] text-lg">{viewingFile.name}</span>
           <div className="w-10"></div> {/* Spacer */}
        </div>

        {/* Content */}
        <div className="flex-1 bg-gray-900 flex items-center justify-center h-full pt-20 pb-4 px-4 w-full">
            {viewingFile.type === 'pdf' ? (
                 <object
                    data={contentUrl}
                    type="application/pdf"
                    className="w-full h-full rounded-lg bg-white shadow-xl"
                >
                    {/* Fallback for object tag - No Download Option */}
                    <div className="flex flex-col items-center justify-center h-full text-white p-6 text-center bg-gray-800 rounded-lg border border-gray-700">
                        <AlertCircle size={48} className="mb-4 text-gray-400" />
                        <p className="mb-2 text-lg font-medium">Preview Unavailable</p>
                        <p className="text-sm text-gray-400">
                            This content cannot be displayed in this browser view.
                        </p>
                    </div>
                </object>
            ) : viewingFile.type === 'image' ? (
                <img src={viewingFile.content} className="max-w-full max-h-full object-contain rounded-lg shadow-xl" alt="Content" />
            ) : (
                <div className="text-white text-center">
                    <p className="mb-4">Preview not available for this file type.</p>
                </div>
            )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 relative max-w-md mx-auto shadow-2xl overflow-hidden">
      {/* Main Content Area */}
      <main className="h-full overflow-y-auto no-scrollbar">
        {activeTab === 'home' && renderHome()}
        {activeTab === 'generate' && renderGenerate()}
        {activeTab === 'library' && renderLibrary()}
        {activeTab === 'settings' && renderSettings()}
      </main>

      {/* Detail Overlay */}
      {viewingNote && renderNoteDetail()}
      
      {/* File Viewer Overlay */}
      {viewingFile && renderFileViewer()}
      
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-20 left-1/2 transform -translate-x-1/2 px-4 py-3 rounded-xl shadow-xl z-[70] flex items-center gap-2 text-sm font-medium animate-fade-in-up transition-all whitespace-nowrap ${toast.type === 'success' ? 'bg-gray-900 text-white' : 'bg-red-500 text-white'}`}>
           {toast.type === 'success' ? <CheckCircle size={16} className="text-green-400" /> : <AlertCircle size={16} />}
           {toast.message}
        </div>
      )}

      {/* Bottom Navigation */}
      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
};

export default App;