import { useState, useEffect } from 'react';
import { db, type WordSet } from '../db';

interface HomeProps {
  onSelectSet: (setId: string) => void;
}

export function Home({ onSelectSet }: HomeProps) {
  const [sets, setSets] = useState<WordSet[]>([]);
  const [newSetName, setNewSetName] = useState('');
  const [showInput, setShowInput] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [wordCounts, setWordCounts] = useState<Record<string, number>>({});
  const [knownCounts, setKnownCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    loadSets();
  }, []);

  async function loadSets() {
    const activeSets = await db.wordSets.where('status').equals('active').reverse().sortBy('created_at');
    setSets(activeSets);

    // Load word counts
    const counts: Record<string, number> = {};
    const known: Record<string, number> = {};
    for (const s of activeSets) {
      const cats = await db.categories.where('set_id').equals(s.id).toArray();
      const catIds = cats.map(c => c.id);
      const words = await db.words.where('category_id').anyOf(catIds).toArray();
      counts[s.id] = words.length;
      known[s.id] = words.filter(w => w.familiarity === 'known').length;
    }
    setWordCounts(counts);
    setKnownCounts(known);
  }

  async function createSet() {
    if (!newSetName.trim()) return;
    const id = crypto.randomUUID();
    await db.wordSets.add({
      id,
      name: newSetName.trim(),
      status: 'active',
      created_at: Date.now(),
    });
    setNewSetName('');
    setShowInput(false);
    loadSets();
  }

  async function archiveSet(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('归档此词汇集？归档后可在设置中恢复。')) return;
    await db.wordSets.update(id, { status: 'archived' });
    loadSets();
  }

  async function deleteSet(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    const count = wordCounts[id] || 0;
    if (!confirm(`确定删除？此词汇集包含 ${count} 个词条，删除后不可恢复。`)) return;
    const cats = await db.categories.where('set_id').equals(id).toArray();
    const catIds = cats.map(c => c.id);
    await db.words.where('category_id').anyOf(catIds).delete();
    await db.categories.where('set_id').equals(id).delete();
    await db.wordSets.delete(id);
    await db.studyProgress.delete(id);
    loadSets();
  }

  async function saveEdit(id: string) {
    if (!editingName.trim()) return;
    await db.wordSets.update(id, { name: editingName.trim() });
    setEditingId(null);
    loadSets();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-slate-800">📚 我的词汇集</h1>
        <p className="text-sm text-slate-500 mt-0.5">翻译官单词记忆助手</p>
      </div>

      <div className="p-4 space-y-3">
        {/* New Set Button */}
        {!showInput ? (
          <button
            onClick={() => setShowInput(true)}
            className="w-full py-3 border-2 border-dashed border-slate-300 rounded-xl text-slate-500 text-sm hover:border-blue-400 hover:text-blue-500 transition-colors"
          >
            + 新建词汇集
          </button>
        ) : (
          <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
            <input
              autoFocus
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-400"
              placeholder="词汇集名称，如「2024年WHO大会」"
              value={newSetName}
              onChange={e => setNewSetName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && createSet()}
            />
            <div className="flex gap-2 mt-3">
              <button
                onClick={createSet}
                className="flex-1 bg-blue-500 text-white py-2 rounded-lg text-sm font-medium"
              >
                创建
              </button>
              <button
                onClick={() => { setShowInput(false); setNewSetName(''); }}
                className="flex-1 bg-slate-100 text-slate-600 py-2 rounded-lg text-sm"
              >
                取消
              </button>
            </div>
          </div>
        )}

        {/* Set List */}
        {sets.map(set => (
          <div
            key={set.id}
            onClick={() => editingId !== set.id && onSelectSet(set.id)}
            className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 cursor-pointer active:bg-slate-50"
          >
            {editingId === set.id ? (
              <div onClick={e => e.stopPropagation()}>
                <input
                  autoFocus
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-400"
                  value={editingName}
                  onChange={e => setEditingName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') saveEdit(set.id); if (e.key === 'Escape') setEditingId(null); }}
                />
                <div className="flex gap-2 mt-2">
                  <button onClick={() => saveEdit(set.id)} className="flex-1 bg-blue-500 text-white py-1.5 rounded-lg text-xs">保存</button>
                  <button onClick={() => setEditingId(null)} className="flex-1 bg-slate-100 text-slate-600 py-1.5 rounded-lg text-xs">取消</button>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-slate-800 truncate">{set.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-slate-400">{wordCounts[set.id] || 0} 个词条</span>
                    {(wordCounts[set.id] || 0) > 0 && (
                      <>
                        <span className="text-xs text-slate-300">·</span>
                        <span className="text-xs text-green-500">
                          已掌握 {knownCounts[set.id] || 0} / {wordCounts[set.id] || 0}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 ml-2 shrink-0">
                  <button
                    onClick={e => { e.stopPropagation(); setEditingId(set.id); setEditingName(set.name); }}
                    className="p-2 text-slate-400 hover:text-blue-500 rounded-lg"
                  >
                    ✏️
                  </button>
                  <button
                    onClick={e => archiveSet(set.id, e)}
                    className="p-2 text-slate-400 hover:text-orange-500 rounded-lg"
                  >
                    📦
                  </button>
                  <button
                    onClick={e => deleteSet(set.id, e)}
                    className="p-2 text-slate-400 hover:text-red-500 rounded-lg"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {sets.length === 0 && !showInput && (
          <div className="text-center py-16 text-slate-400">
            <div className="text-4xl mb-3">📖</div>
            <p className="text-sm">还没有词汇集</p>
            <p className="text-xs mt-1">点击上方按钮新建，或导入 Word 文档</p>
          </div>
        )}
      </div>
    </div>
  );
}
