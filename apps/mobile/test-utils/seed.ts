import { createLibrary } from '@/lib/library/library';
import type { ContentLanguage, LibraryItem, LibraryKind } from '@/lib/library/types';
import { mp3Bytes, pdfBytes, type MemoryPhone } from './memoryServices';

/** Puts files into the fake phone's library before the app starts, as if added in an earlier session. */
export async function seedLibrary(
  phone: MemoryPhone,
  files: { kind: LibraryKind; name: string; seed?: number; language?: ContentLanguage }[],
): Promise<LibraryItem[]> {
  const library = createLibrary(phone);
  const added: LibraryItem[] = [];
  for (const [index, f] of files.entries()) {
    const bytes = f.kind === 'audio' ? mp3Bytes(f.seed ?? index + 1) : pdfBytes(String(f.seed ?? index + 1));
    const out = await library.importFiles(f.kind, [phone.stage(f.name, bytes)], { language: f.language });
    const item = out.added[0];
    if (!item) throw new Error(`could not seed ${f.name}: ${out.failed[0]?.error.message}`);
    added.push(item);
  }
  return added;
}

/** Reads back what the app saved to the fake phone, as a new session would see it. */
export async function reopen(phone: MemoryPhone): Promise<LibraryItem[]> {
  const library = createLibrary(phone);
  await library.load();
  return library.list();
}
