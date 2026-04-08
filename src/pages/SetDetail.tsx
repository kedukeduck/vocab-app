import { useState, useEffect } from 'react';
import { db, type Category, type Word } from '../db';
import { ImportWord } from '../components/ImportWord';
import { GlobalSearch } from '../components/GlobalSearch';

interface SetDetailProps {
  setId: string;
  onBack: () => void;
  onStudy: (setId: string) => void;
}

export function SetDetail({ setId, onBack, onStudy }: SetDetailProps) {
  const [setName, setSetName] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [words, setWords] = useState<Record<string, Word[]>>({});
  const [showImport, setShowImport] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [editingWord, setEditingWord] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ chinese: '', english: '', note: '' });
  const [newWordCat, setNewWordCat] = useState<string | null>(null);
  const [newWordForm, setNewWordForm] = useState({ chinese: '', english: '', note: '' });
  const [newCatName, setNewCatName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadData();
  }, [setId]);

  async function loadData() {
    const set = await db.wordSets.get(setId);
    if (set) setSetName(set.name);

    const cats = await db.categories.where('set_id').equals(setId).sortBy('order');
    setCategories(cats);

    const wordMap: Record<string, Word[]> = {};
    for (const cat of cats) {
      wordMap[cat.id] = await db.words.where('category_id').equals(cat.id).toArray();
    }
    setWords(wordMap);
    setExpandedCats(new Set(cats.map(c => c.id)));
  }

  async function exportCSV() {
    const includeFamiliarity = confirm('导出时是否包含熟悉度字段？\n确定=包含，取消=不包含');
    const rows: string[][] = [['套名', '分类', '中文', '英文', '备注', ...(includeFamiliarity ? ['熟悉度'] : [])]];
    for (const cat of categories) {
      const ws = words[cat.id] || [];
      for (const w of ws) {
        rows.push([setName, cat.name, w.chinese, w.english, w.note || '', ...(includeFamiliarity ? [w.familiarity] : [])]);
      }
    }
    const csv = rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${setName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function saveEditWord(wordId: string) {
    if (!editForm.chinese.trim() || !editForm.english.trim()) return;
    await db.words.update(wordId, {
      chinese: editForm.chinese.trim(),
      english: editForm.english.trim(),
      note: editForm.note.trim() || undefined,
    });
    setEditingWord(null);
    loadData();
  }

  async function deleteWord(wordId: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('删除此词条？')) return;
    await db.words.delete(wordId);
    loadData();
  }

  async function addWord(catId: string) {
    if (!newWordForm.chinese.trim() || !newWordForm.english.trim()) return;
    await db.words.add({
      id: crypto.randomUUID(),
      category_id: catId,
      chinese: newWordForm.chinese.trim(),
      english: newWordForm.english.trim(),
      note: newWordForm.note.trim() || undefined,
      familiarity: 'unknown',
    });
    setNewWordCat(null);
    setNewWordForm({ chinese: '', english: '', note: '' });
    loadData();
  }

  async function addCategory() {
    if (!newCatName.trim()) return;
    await db.categories.add({
      id: crypto.randomUUID(),
      set_id: setId,
      name: newCatName.trim(),
      order: categories.length,
    });
    setNewCatName('');
    setShowNewCat(false);
    loadData();
  }

  async function deleteCat(catId: string, e: React.MouseEvent) {
    e.stopPropagation();
    const count = (words[catId] || []).length;
    if (!confirm(`删除分类「${categories.find(c => c.id === catId)?.name}」及其 ${count} 个词条？`)) return;
    await db.words.where('category_id').equals(catId).delete();
    await db.categories.delete(catId);
    loadData();
  }

  const totalWords = Object.values(words).reduce((sum, ws) => sum + ws.length, 0);

  if (showImport) {
    return <ImportWord setId={setId} onBack={() => { setShowImport(false); loadData(); }} />;
  }
  if (showSearch) {
    return <GlobalSearch currentSetId={setId} onBack={() => { setShowSearch(false); loadData(); }} />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-3 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-blue-500 text-sm">← 返回</button>
          <h1 className="flex-1 text-base font-bold text-slate-800 truncate">{setName}</h1>
          <button onClick={() => setShowSearch(true)} className="text-slate-500 text-xl">🔍</button>
        </div>
        <div className="flex items-center justify-between mt-2">
          <span className="text-xs text-slate-400">{totalWords} 个词条</span>
          <div className="flex gap-2">
            <button onClick={() => setShowImport(true)} className="text-xs bg-slate-100 px-3 py-1.5 rounded-lg text-slate-600">📄 导入 Word</button>
            <button onClick={exportCSV} className="text-xs bg-slate-100 px-3 py-1.5 rounded-lg text-slate-600">📊 导出 CSV</button>
          </div>
        </div>
      </div>

      {/* Study Button */}
      {totalWords > 0 && (
        <div className="px-4 pt-4">
          <button
            onClick={() => onStudy(setId)}
            className="w-full bg-blue-500 text-white py-3 rounded-xl font-medium text-sm shadow-sm active:bg-blue-600"
          >
            🃏 开始复习 ({totalWords} 词)
          </button>
        </div>
      )}

      <div className="p-4 space-y-4">
        {categories.map(cat => (
          <div key={cat.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            {/* Category Header */}
            <div
              className="flex items-center justify-between px-4 py-3 cursor-pointer"
              onClick={() => setExpandedCats(prev => {
                const next = new Set(prev);
                if (next.has(cat.id)) next.delete(cat.id);
                else next.add(cat.id);
                return next;
              })}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-700">{cat.name}</span>
                <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                  {(words[cat.id] || []).length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={e => { e.stopPropagation(); setNewWordCat(cat.id); setNewWordForm({ chinese: '', english: '', note: '' }); }}
                  className="text-xs text-blue-500 px-2 py-1"
                >+ 添加</button>
                <button onClick={e => deleteCat(cat.id, e)} className="text-xs text-slate-400 px-1 py-1">🗑️</button>
                <span className="text-slate-400 text-xs ml-1">{expandedCats.has(cat.id) ? '▲' : '▼'}</span>
              </div>
            </div>

            {/* Add Word Form */}
            {newWordCat === cat.id && (
              <div className="px-4 pb-3 border-t border-slate-100 bg-blue-50">
                <div className="pt-3 space-y-2">
                  <input
                    autoFocus
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-400 bg-white"
                    placeholder="中文"
                    value={newWordForm.chinese}
                    onChange={e => setNewWordForm(p => ({ ...p, chinese: e.target.value }))}
                  />
                  <input
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-400 bg-white"
                    placeholder="English"
                    value={newWordForm.english}
                    onChange={e => setNewWordForm(p => ({ ...p, english: e.target.value }))}
                  />
                  <input
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-400 bg-white"
                    placeholder="备注（可选）"
                    value={newWordForm.note}
                    onChange={e => setNewWordForm(p => ({ ...p, note: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && addWord(cat.id)}
                  />
                  <div className="flex gap-2">
                    <button onClick={() => addWord(cat.id)} className="flex-1 bg-blue-500 text-white py-2 rounded-lg text-xs">添加</button>
                    <button onClick={() => setNewWordCat(null)} className="flex-1 bg-white text-slate-600 py-2 rounded-lg text-xs border border-slate-200">取消</button>
                  </div>
                </div>
              </div>
            )}

            {/* Word List */}
            {expandedCats.has(cat.id) && (
              <div className="divide-y divide-slate-100">
                {(words[cat.id] || []).map(word => (
                  <div key={word.id} className="px-4 py-2.5">
                    {editingWord === word.id ? (
                      <div className="space-y-2">
                        <input
                          autoFocus
                          className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm outline-none focus:border-blue-400"
                          value={editForm.chinese}
                          onChange={e => setEditForm(p => ({ ...p, chinese: e.target.value }))}
                        />
                        <input
                          className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm outline-none focus:border-blue-400"
                          value={editForm.english}
                          onChange={e => setEditForm(p => ({ ...p, english: e.target.value }))}
                        />
                        <input
                          className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm outline-none focus:border-blue-400"
                          placeholder="备注（可选）"
                          value={editForm.note}
                          onChange={e => setEditForm(p => ({ ...p, note: e.target.value }))}
                        />
                        <div className="flex gap-2">
                          <button onClick={() => saveEditWord(word.id)} className="flex-1 bg-blue-500 text-white py-1.5 rounded-lg text-xs">保存</button>
                          <button onClick={() => setEditingWord(null)} className="flex-1 bg-slate-100 text-slate-600 py-1.5 rounded-lg text-xs">取消</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className="flex-1 min-w-0 cursor-pointer"
                          onClick={() => { setEditingWord(word.id); setEditForm({ chinese: word.chinese, english: word.english, note: word.note || '' }); }}
                        >
                          <div className="text-sm text-slate-800">{word.chinese}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{word.english}</div>
                          {word.note && <div className="text-xs text-slate-400 mt-0.5 italic">{word.note}</div>}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                            word.familiarity === 'known' ? 'bg-green-100 text-green-600' :
                            word.familiarity === 'unsure' ? 'bg-yellow-100 text-yellow-600' :
                            'bg-red-100 text-red-500'
                          }`}>
                            {word.familiarity === 'known' ? '✓' : word.familiarity === 'unsure' ? '~' : '✗'}
                          </span>
                          <button onClick={e => deleteWord(word.id, e)} className="text-slate-300 hover:text-red-400 p-1 text-sm">🗑️</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {/* New Category */}
        {showNewCat ? (
          <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
            <input
              autoFocus
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-400"
              placeholder="分类名称，如「开幕程序用语」"
              value={newCatName}
              onChange={e => setNewCatName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addCategory()}
            />
            <div className="flex gap-2 mt-2">
              <button onClick={addCategory} className="flex-1 bg-blue-500 text-white py-2 rounded-lg text-sm">创建分类</button>
              <button onClick={() => setShowNewCat(false)} className="flex-1 bg-slate-100 text-slate-600 py-2 rounded-lg text-sm">取消</button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowNewCat(true)}
            className="w-full py-3 border-2 border-dashed border-slate-300 rounded-xl text-slate-500 text-sm hover:border-blue-400 hover:text-blue-500 transition-colors"
          >
            + 新增分类
          </button>
        )}
      </div>
    </div>
  );
}
