import React from 'react';
import { StudyNote } from '../types';
import { Trash2, BookOpen } from 'lucide-react';

interface NoteCardProps {
  note: StudyNote;
  onDelete?: (id: string) => void;
  onClick?: (note: StudyNote) => void;
}

export const NoteCard: React.FC<NoteCardProps> = ({ note, onDelete, onClick }) => {
  return (
    <div 
      className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mb-4 active:bg-gray-50 transition-colors cursor-pointer"
      onClick={() => onClick && onClick(note)}
    >
      <div className="flex justify-between items-start mb-2">
        <span className="inline-block px-2 py-1 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-600 uppercase tracking-wide">
          {note.subject}
        </span>
        <span className="text-xs text-gray-400">
          {new Date(note.createdAt).toLocaleDateString()}
        </span>
      </div>
      
      <h3 className="text-lg font-bold text-gray-800 mb-1 leading-tight">{note.topic}</h3>
      <p className="text-sm text-gray-500 line-clamp-2 mb-3">
        {note.content.substring(0, 100)}...
      </p>

      <div className="flex justify-between items-center border-t border-gray-100 pt-3">
        <div className="flex items-center text-xs text-gray-500 gap-1">
          <BookOpen size={14} />
          <span className="capitalize">{note.type}</span>
        </div>
        
        {onDelete && (
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onDelete(note.id);
            }}
            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
    </div>
  );
};