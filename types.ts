export type StudyType = 'summary' | 'quiz' | 'explanation' | 'textbook' | 'solutions' | 'notes' | 'paper' | 'flashcards';

export type FileType = 'pdf' | 'doc' | 'sheet' | 'image' | 'other';

export interface UploadedFile {
  id: string;
  name: string;
  type: FileType;
  size: string;
  chapter: number;
  subject: string;
  standard: number;
  resourceType: StudyType;
  date: number;
  content?: string; // Base64 data string for offline viewing
}

export interface StudyNote {
  id: string;
  topic: string;
  subject: string;
  content: string;
  createdAt: number;
  type: StudyType;
  standard?: number;
  chapter?: number;
}

export type ViewState = 'home' | 'generate' | 'library' | 'settings';

export enum Subject {
  ENGLISH_FL = 'English (FL)',
  HINDI_SL = 'Hindi (SL)',
  GUJARATI_SL = 'Gujarati (SL)',
  MATHS = 'Maths',
  SCIENCE = 'Science',
  SOCIAL_SCIENCE = 'Social Science',
  COMPUTER = 'Computer',
  SANSKRIT = 'Sanskrit',
  GENERAL = 'General Knowledge'
}