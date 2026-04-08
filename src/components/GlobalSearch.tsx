import { useState, useEffect } from 'react';
import { db, type Word, type Category, type WordSet } from '../db';

interface GlobalSearchProps {
  currentSetId: string;
  onBack: () => void;
}

interface SearchResult extends Word {
  categoryName: string;
  setName: string;
  setId: string;
}

export function GlobalSearch({ currentSetId, onBack }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [targetCatId, setTargetCatId] = useState<string>('');
  const [addingWordId, setAddingWordId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadCurrentCategories();
  }, [currentSetId]);

  async function loadCurrentCategories() {
    const cats = await db.categories.where('set_id').equals(currentSetId).sortBy('order');
    setCategories(cats);
    if (cats.length > 0) setTargetCatId(cats[0].id);
  }

  async function search(q: string) {
    setQuery(q);
    if (q.trim().length < 1) {
      setResults([]);
      return;
    }
    const lower = q.toLowerCase();

    const allWords = await db.words.toArray();
    const allCats = await db.categories.toArray();
    const allSets = await db.wordSets.toArray();

    const catMap = new Map<string, Category>(allCats.map(c => [c.id, c]));
    const setMap = new Map<string, WordSet>(allSets.map(s => [s.id, s]));

    const matched: SearchResult[] = [];
    for (const w of allWords) {
      if (w.chinese.toLowerCase().includes(lower) || w.english.toLowerCase().includes(lower)) {
        const cat = catMap.get(w.category_id);
        if (!cat) continue;
        const set = setMap.get(cat.set_id);
        if (!set) continue;
        matched.push({
          ...w,
          categoryName: cat.name,
          setName: set.name,
          setId: cat.set_id,
        });
      }
    }
    setResults(matched.slice(0, 50));
  }

  async function addToCurrentSet(word: SearchResult) {
    if (!targetCatId) return;
    setAddingWordId(word.id);

    // Check duplicate
    const existing = await db.words.where('category_id').equals(targetCatId).filter(
      w => w.chinese === word.chinese && w.english === word.english
    ).first();

    if (existing) {
      alert('该词条已存在于目标分类中');
      setAddingWordId(null);
      return;
    }

    await db.words.add({
      id: crypto.randomUUID(),
      category_id: targetCatId,
      chinese: word.chinese,
      english: word.english,
      note: word.note,
      familiarity: 'unknown',
    });

    setAddedIds(prev => new Set([...prev, word.id]));
    setAddingWordId(null);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-3 sticky top-0 z-10">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={onBack} className="text-blue-500 text-sm">← 返回</button>
          <h1 className="text-base font-bold text-slate-800">全局搜索</h1>
        </div>
        <input
          autoFocus
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-blue-400"
          placeholder="搜索中文或英文词条..."
          value={query}
          onChange={e => search(e.target.value)}
        />
      </div>

      {/* Target category selector */}
      {categories.length > 0 && query && results.length > 0 && (
        <div className="px-4 py-3 bg-blue-50 border-b border-blue-100">
          <p className="text-xs text-blue-600 mb-2">添加到当前词汇集的分类：</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setTargetCatId(cat.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs ${targetCatId === cat.id ? 'bg-blue-500 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="p-4 space-y-2">
        {results.length === 0 && query && (
          <div className="text-center py-12 text-slate-400 text-sm">
            没有找到相关词条
          </div>
        )}
        {results.length === 0 && !query && (
          <div className="text-center py-12 text-slate-400 text-sm">
            输入关键词搜索所有词汇集
          </div>
        )}
        {results.map(result => (
          <div key={result.id} className="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-slate-800">{result.chinese}</div>
                <div className="text-xs text-slate-500 mt-0.5">{result.english}</div>
                {result.note && <div className="text-xs text-slate-400 mt-0.5 italic">{result.note}</div>}
                <div className="text-xs text-slate-400 mt-1.5">
                  {result.setId === currentSetId ? (
                    <span className="text-blue-500">当前词汇集</span>
                  ) : (
                    <span>{result.setName}</span>
                  )} · {result.categoryName}
                </div>
              </div>
              {result.setId !== currentSetId && categories.length > 0 && (
                <button
                  onClick={() => addToCurrentSet(result)}
                  disabled={addingWordId === result.id || addedIds.has(result.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    addedIds.has(result.id)
                      ? 'bg-green-100 text-green-600'
                      : 'bg-blue-50 text-blue-500 active:bg-blue-100'
                  } disabled:opacity-50`}
                >
                  {addedIds.has(result.id) ? '✓ 已添加' : '+ 添加'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
