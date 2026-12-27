import { openDatabaseSync } from 'expo-sqlite';

/** One recording or one file, and its text. */
export type Part = {
  id: number;
  kind: 'live' | 'file';
  /** The name of the file; empty for a recording. */
  name: string;
  lang: string;
  /** How long the sound is. */
  seconds: number;
  /** How long a file took to turn into text, in seconds; 0 for a recording, which is written as it is spoken. */
  took: number;
  text: string;
};

/** What changes while a part is written. */
export type Progress = Pick<Part, 'text' | 'seconds' | 'took'>;

export type Conversation = {
  id: number;
  /** Empty until there is text to take it from. */
  title: string;
  /** Whether the user gave the title. */
  named: boolean;
  updated: number;
};

/**
 * Only text is kept, never sound. A database and not files, so that a phone that switches off in the
 * middle of a save loses nothing older.
 */
const db = openDatabaseSync('conversations.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL DEFAULT '',
    named INTEGER NOT NULL DEFAULT 0,
    updated INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS parts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation INTEGER NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    lang TEXT NOT NULL,
    seconds REAL NOT NULL DEFAULT 0,
    took REAL NOT NULL DEFAULT 0,
    text TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS parts_by_conversation ON parts (conversation);
`);

export const storage = {
  /** Newest first. */
  conversations: (): Conversation[] =>
    db
      .getAllSync<Omit<Conversation, 'named'> & { named: number }>('SELECT id, title, named, updated FROM conversations ORDER BY updated DESC, id DESC')
      .map((c) => ({ ...c, named: c.named === 1 })),

  parts: (conversation: number): Part[] => db.getAllSync<Part>('SELECT id, kind, name, lang, seconds, took, text FROM parts WHERE conversation = ? ORDER BY id', conversation),

  addConversation: (updated: number): number => db.runSync('INSERT INTO conversations (updated) VALUES (?)', updated).lastInsertRowId,

  saveConversation: ({ id, title, named, updated }: Conversation) =>
    void db.runSync('UPDATE conversations SET title = ?, named = ?, updated = ? WHERE id = ?', title, named ? 1 : 0, updated, id),

  removeConversation: (id: number) => void db.runSync('DELETE FROM conversations WHERE id = ?', id),

  addPart: (conversation: number, part: Pick<Part, 'kind' | 'name' | 'lang'>): number =>
    db.runSync('INSERT INTO parts (conversation, kind, name, lang) VALUES (?, ?, ?, ?)', conversation, part.kind, part.name, part.lang).lastInsertRowId,

  savePart: (id: number, { text, seconds, took }: Progress) => void db.runSync('UPDATE parts SET text = ?, seconds = ?, took = ? WHERE id = ?', text, seconds, took, id),

  removePart: (id: number) => void db.runSync('DELETE FROM parts WHERE id = ?', id),

  /** Drops what an app that was closed at once has left without any text. */
  removeEmpty: () =>
    db.execSync(`DELETE FROM parts WHERE text = ''; DELETE FROM conversations WHERE id NOT IN (SELECT conversation FROM parts);`),
};
