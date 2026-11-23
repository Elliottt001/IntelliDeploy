import {readDraft, saveDraft, type Draft} from './workspaceStorage';

type Entry = {content: string; revision: number; saved: number; draft?: Draft;
  timer?: ReturnType<typeof setTimeout>; writing?: Promise<Draft>; onError?: (error: unknown) => void};
const entries = new Map<string, Entry>();

export const draftBuffer = {
  update(key: string, content: string, onError?: (error: unknown) => void): void {
    const entry = entries.get(key) ?? {content, revision: 0, saved: -1};
    entry.content = content; entry.revision++; entry.onError = onError;
    entries.set(key, entry);
    clearTimeout(entry.timer);
    // Persist only after the input quiets; a failed write stays dirty for retry.
    entry.timer = setTimeout(() => {void this.flush(key).catch(error => entry.onError?.(error));}, 300);
  },
  async flush(key: string): Promise<Draft> {
    const entry = entries.get(key);
    if (!entry) {
      const draft = await readDraft(key);
      if (!draft) throw new Error('没有可提交的草稿');
      return draft;
    }
    clearTimeout(entry.timer);
    if (entry.writing) return entry.writing;
    const write = async () => {
      while (entry.saved !== entry.revision) {
        const revision = entry.revision;
        const draft = await saveDraft(key, entry.content);
        entry.draft = draft; entry.saved = revision;
      }
      return entry.draft!;
    };
    const pending = write(); entry.writing = pending;
    try {return await pending;} finally {if (entry.writing === pending) entry.writing = undefined;}
  },
  async dispose(key: string): Promise<void> {
    const entry = entries.get(key);
    if (!entry) return;
    entry.onError = undefined;
    clearTimeout(entry.timer);
    if (entry.saved !== entry.revision || entry.writing) await this.flush(key);
    // Never resurrect an acknowledged clean draft or drop a later input.
    if (entries.get(key) === entry && entry.saved === entry.revision) {clearTimeout(entry.timer); entries.delete(key);}
  },
};
