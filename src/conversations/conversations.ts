import { storage, type Conversation, type Part, type Progress } from './storage';

import { strings } from '@/i18n';
import { settings } from '@/settings';
import { join, titleOf } from '@/speech/transcript';
import { createStore } from '@/utils/store';

/** Where the text of a running recognition goes. */
export type PartRef = { conversation: number; id: number };

type State = {
  list: Conversation[];
  /** The conversation on screen; null for a new one, which is made when something starts in it. */
  open: number | null;
  /** What the open conversation holds. */
  parts: Part[];
};

function initial(): State {
  storage.removeEmpty();
  const list = storage.conversations();
  const last = settings.get().conversation;
  const open = list.some((c) => c.id === last) ? last : null;
  return { list, open, parts: open === null ? [] : storage.parts(open) };
}

export const conversations = createStore<State>(initial());

export function openConversation(id: number | null) {
  if (id === conversations.get().open) return;
  conversations.set({ open: id, parts: id === null ? [] : storage.parts(id) });
  settings.set({ conversation: id });
}

export function shownTitle(c: Conversation): string {
  return c.title || strings.chats.new;
}

/** Saves a changed conversation and puts it on top of the list. */
function update(id: number, change: Partial<Conversation>) {
  const { list } = conversations.get();
  const old = list.find((c) => c.id === id);
  if (!old) return;
  const next = { ...old, ...change };
  storage.saveConversation(next);
  conversations.set({ list: change.updated ? [next, ...list.filter((c) => c !== old)] : list.map((c) => (c === old ? next : c)) });
}

/** Adds a recording or a file to the open conversation, or to a new one. */
export function beginPart(part: Pick<Part, 'kind' | 'name' | 'lang'>): PartRef {
  const now = Date.now();
  let { open: conversation } = conversations.get();
  if (conversation === null) {
    conversation = storage.addConversation(now);
    conversations.set({ list: [{ id: conversation, title: '', named: false, updated: now }, ...conversations.get().list] });
    openConversation(conversation);
  } else {
    update(conversation, { updated: now });
  }
  const id = storage.addPart(conversation, part);
  conversations.set({ parts: [...conversations.get().parts, { ...part, id, seconds: 0, took: 0, text: '' }] });
  return { conversation, id };
}

export function savePart(ref: PartRef, progress: Progress) {
  const { list, open } = conversations.get();
  const c = list.find((x) => x.id === ref.conversation);
  if (!c) return; // deleted meanwhile
  storage.savePart(ref.id, progress);
  if (open === ref.conversation) conversations.set({ parts: conversations.get().parts.map((p) => (p.id === ref.id ? { ...p, ...progress } : p)) });
  if (c.named || !progress.text) return;
  const parts = open === ref.conversation ? conversations.get().parts : storage.parts(ref.conversation);
  if (parts[0]?.id !== ref.id) return;
  const title = titleOf(progress.text);
  if (title !== c.title) update(c.id, { title });
}

/** Ends a recognition. One that brought no text leaves no trace. */
export function endPart(ref: PartRef, progress: Progress) {
  if (progress.text) return savePart(ref, progress);
  storage.removePart(ref.id);
  if (conversations.get().open === ref.conversation) conversations.set({ parts: conversations.get().parts.filter((p) => p.id !== ref.id) });
  if (storage.parts(ref.conversation).length === 0) removeConversation(ref.conversation);
}

export function renameConversation(id: number, title: string) {
  update(id, { title: title.trim(), named: title.trim() !== '' });
}

export function removeConversation(id: number) {
  storage.removeConversation(id);
  if (conversations.get().open === id) openConversation(null);
  conversations.set({ list: conversations.get().list.filter((c) => c.id !== id) });
}

export function conversationText(id: number): string {
  return join(...storage.parts(id).map((p) => p.text));
}
