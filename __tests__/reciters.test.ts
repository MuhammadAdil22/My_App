import { SAUDI_RECITERS } from '@/data/reciters';

describe('Saudi reciter catalog', () => {
  it('has unique ids and non-empty names', () => {
    const ids = SAUDI_RECITERS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of SAUDI_RECITERS) {
      expect(r.nameEn.trim()).not.toBe('');
      expect(r.nameAr.trim()).not.toBe('');
      expect(r.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });

  it('contains the Saudi reciters from the project brief', () => {
    const ids = SAUDI_RECITERS.map((r) => r.id);
    for (const id of [
      'abdul-rahman-al-sudais',
      'saud-al-shuraim',
      'maher-al-muaiqly',
      'yasser-al-dosari',
      'bandar-baleela',
      'abdullah-awad-al-juhany',
    ]) {
      expect(ids).toContain(id);
    }
  });

  it('links no audio: every field is plain text and none is an address', () => {
    for (const r of SAUDI_RECITERS) {
      expect(Object.keys(r).sort()).toEqual(['country', 'id', 'nameAr', 'nameEn']);
      expect(JSON.stringify(r)).not.toMatch(/https?:/i);
    }
  });
});
