import Dexie, { type Table } from 'dexie';

export interface WordSet {
  id: string;
  name: string;
  status: 'active' | 'archived';
  created_at: number;
}

export interface Category {
  id: string;
  set_id: string;
  name: string;
  order: number;
}

export interface Word {
  id: string;
  category_id: string;
  chinese: string;
  english: string;
  note?: string;
  familiarity: 'unknown' | 'unsure' | 'known';
  last_reviewed_at?: number;
}

export interface StudyProgress {
  set_id: string;
  last_word_id: string;
  updated_at: number;
}

class VocabDB extends Dexie {
  wordSets!: Table<WordSet>;
  categories!: Table<Category>;
  words!: Table<Word>;
  studyProgress!: Table<StudyProgress>;

  constructor() {
    super('VocabApp');
    this.version(1).stores({
      wordSets: 'id, status, created_at',
      categories: 'id, set_id, order',
      words: 'id, category_id, familiarity',
      studyProgress: 'set_id',
    });
  }
}

export const db = new VocabDB();

// Seed demo data
export async function seedDemoData() {
  const count = await db.wordSets.count();
  if (count > 0) return;

  const setId = 'demo-set-001';
  const cat1Id = 'cat-demo-001';
  const cat2Id = 'cat-demo-002';

  await db.wordSets.add({
    id: setId,
    name: '2024年WHO医疗大会',
    status: 'active',
    created_at: Date.now(),
  });

  await db.categories.bulkAdd([
    { id: cat1Id, set_id: setId, name: '开幕程序用语', order: 0 },
    { id: cat2Id, set_id: setId, name: '医疗专业术语', order: 1 },
  ]);

  await db.words.bulkAdd([
    { id: 'w001', category_id: cat1Id, chinese: '欢迎辞', english: 'Welcome address', familiarity: 'unknown' },
    { id: 'w002', category_id: cat1Id, chinese: '主席团', english: 'Presidium', familiarity: 'unknown' },
    { id: 'w003', category_id: cat1Id, chinese: '议程', english: 'Agenda', familiarity: 'known' },
    { id: 'w004', category_id: cat1Id, chinese: '与会代表', english: 'Delegates', familiarity: 'unsure' },
    { id: 'w005', category_id: cat1Id, chinese: '全体会议', english: 'Plenary session', familiarity: 'unknown' },
    { id: 'w006', category_id: cat2Id, chinese: '传染病', english: 'Infectious disease', familiarity: 'known' },
    { id: 'w007', category_id: cat2Id, chinese: '疫苗接种', english: 'Vaccination', familiarity: 'known' },
    { id: 'w008', category_id: cat2Id, chinese: '抗体', english: 'Antibody', familiarity: 'unsure' },
    { id: 'w009', category_id: cat2Id, chinese: '流行病学', english: 'Epidemiology', familiarity: 'unknown' },
    { id: 'w010', category_id: cat2Id, chinese: '世界卫生大会', english: 'World Health Assembly', familiarity: 'unknown' },
  ]);
}
