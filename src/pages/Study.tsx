import { useState, useEffect } from 'react';
import { db, type Word, type Category } from '../db';

interface StudyProps {
  setId: string;
  onBack: () => void;
}

type FamiliarityFilter = 'all' | 'unknown' | 'unsure' | 'unknown+unsure';

export function Study({ setId, onBack }: StudyProps) {
  const [setName, setSetName] = useState('');
  const [allWords, setAllWords] = useState<Word[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [studyWords, setStudyWords] = useState<Word[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isReverse, setIsReverse] = useState(false);
  const [filter, setFilter] = useState<FamiliarityFilter>('all');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [showSettings, setShowSettings] = useState(false);
  const [sessionStats, setSessionStats] = useState({ known: 0, unsure: 0, unknown: 0 });
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    loadData();
  }, [setId]);

  async function loadData() {
    const set = await db.wordSets.get(setId);
    if (set) setSetName(set.name);

    const cats = await db.categories.where('set_id').equals(setId).sortBy('order');
    setCategories(cats);

    const catIds = cats.map(c => c.id);
    const ws = await db.words.where('category_id').anyOf(catIds).toArray();
    setAllWords(ws);

    // Resume from progress
    const progress = await db.studyProgress.get(setId);
    let startIndex = 0;
    if (progress) {
      const idx = ws.findIndex(w => w.id === progress.last_word_id);
      if (idx >= 0) startIndex = idx;
    }
    
    setStudyWords(ws);
    setCurrentIndex(startIndex);
    setFinished(false);
    setIsFlipped(false);
  }

  function buildStudyList(words: Word[], f: FamiliarityFilter, catId: string) {
    let filtered = words;
    if (catId !== 'all') filtered = filtered.filter(w => w.category_id === catId);
    if (f === 'unknown') filtered = filtered.filter(w => w.familiarity === 'unknown');
    else if (f === 'unsure') filtered = filtered.filter(w => w.familiarity === 'unsure');
    else if (f === 'unknown+unsure') filtered = filtered.filter(w => w.familiarity !== 'known');
    return filtered;
  }

  function applySettings() {
    const list = buildStudyList(allWords, filter, selectedCatId);
    setStudyWords(list);
    setCurrentIndex(0);
    setIsFlipped(false);
    setFinished(false);
    setShowSettings(false);
    setSessionStats({ known: 0, unsure: 0, unknown: 0 });
  }

  async function markFamiliarity(fam: 'known' | 'unsure' | 'unknown') {
    const word = studyWords[currentIndex];
    if (!word) return;

    await db.words.update(word.id, { familiarity: fam, last_reviewed_at: Date.now() });

    setSessionStats(prev => ({ ...prev, [fam]: prev[fam] + 1 }));

    // Save progress
    const nextIndex = currentIndex + 1;
    if (nextIndex < studyWords.length) {
      await db.studyProgress.put({ set_id: setId, last_word_id: studyWords[nextIndex].id, updated_at: Date.now() });
      setCurrentIndex(nextIndex);
      setIsFlipped(false);
    } else {
      await db.studyProgress.put({ set_id: setId, last_word_id: studyWords[0]?.id || '', updated_at: Date.now() });
      setFinished(true);
    }
  }

  const current = studyWords[currentIndex];
  const progress = studyWords.length > 0 ? ((currentIndex) / studyWords.length) * 100 : 0;

  if (showSettings) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setShowSettings(false)} className="text-blue-500 text-sm">← 返回</button>
            <h1 className="text-base font-bold text-slate-800">复习设置</h1>
          </div>
        </div>
        <div className="p-4 space-y-4">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
            <h3 className="text-sm font-medium text-slate-700 mb-3">复习方向</h3>
            <div className="space-y-2">
              {[
                { value: false, label: '看中文 → 猜英文（默认）' },
                { value: true, label: '看英文 → 猜中文（反向）' },
              ].map(opt => (
                <button
                  key={String(opt.value)}
                  onClick={() => setIsReverse(opt.value)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm ${isReverse === opt.value ? 'border-blue-400 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
            <h3 className="text-sm font-medium text-slate-700 mb-3">复习范围 - 熟悉度</h3>
            <div className="space-y-2">
              {[
                { value: 'all', label: '全部词条' },
                { value: 'unknown+unsure', label: '不会 + 模糊' },
                { value: 'unknown', label: '只刷不会的' },
                { value: 'unsure', label: '只刷模糊的' },
              ].map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setFilter(opt.value as FamiliarityFilter)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm ${filter === opt.value ? 'border-blue-400 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}
                >
                  {opt.label}
                  {opt.value !== 'all' && (
                    <span className="ml-2 text-xs text-slate-400">
                      ({buildStudyList(allWords, opt.value as FamiliarityFilter, selectedCatId).length} 词)
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
            <h3 className="text-sm font-medium text-slate-700 mb-3">复习范围 - 分类</h3>
            <div className="space-y-2">
              <button
                onClick={() => setSelectedCatId('all')}
                className={`w-full text-left px-4 py-3 rounded-xl border text-sm ${selectedCatId === 'all' ? 'border-blue-400 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}
              >
                全部分类
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm ${selectedCatId === cat.id ? 'border-blue-400 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={applySettings}
            className="w-full bg-blue-500 text-white py-3 rounded-xl font-medium text-sm"
          >
            开始复习 ({buildStudyList(allWords, filter, selectedCatId).length} 词)
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const total = sessionStats.known + sessionStats.unsure + sessionStats.unknown;
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-3">
          <button onClick={onBack} className="text-blue-500 text-sm">← 返回词汇集</button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="text-6xl mb-4">🎉</div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">本轮复习完成！</h2>
          <p className="text-sm text-slate-500 mb-8">{setName}</p>
          <div className="w-full max-w-xs bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">共复习</span>
              <span className="font-bold text-slate-800">{total} 词</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-green-600">✓ 熟悉</span>
              <span className="font-medium text-green-600">{sessionStats.known}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-yellow-600">~ 模糊</span>
              <span className="font-medium text-yellow-600">{sessionStats.unsure}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-red-500">✗ 不会</span>
              <span className="font-medium text-red-500">{sessionStats.unknown}</span>
            </div>
          </div>
          <div className="flex gap-3 mt-8 w-full max-w-xs">
            <button
              onClick={() => { applySettings(); }}
              className="flex-1 bg-blue-500 text-white py-3 rounded-xl text-sm font-medium"
            >
              再刷一遍
            </button>
            <button
              onClick={onBack}
              className="flex-1 bg-slate-100 text-slate-600 py-3 rounded-xl text-sm"
            >
              返回
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-8 text-center">
        <div className="text-4xl mb-4">😅</div>
        <p className="text-slate-600 mb-4">没有符合条件的词条</p>
        <button onClick={onBack} className="text-blue-500 text-sm">← 返回</button>
      </div>
    );
  }

  const front = isReverse ? current.english : current.chinese;
  const back = isReverse ? current.chinese : current.english;
  const frontLabel = isReverse ? 'English' : '中文';
  const backLabel = isReverse ? '中文' : 'English';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-3">
        <div className="flex items-center justify-between">
          <button onClick={onBack} className="text-blue-500 text-sm">← 返回</button>
          <span className="text-xs text-slate-500">{currentIndex + 1} / {studyWords.length}</span>
          <button onClick={() => setShowSettings(true)} className="text-slate-500 text-sm">⚙️</button>
        </div>
        {/* Progress bar */}
        <div className="mt-3 h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Card Area */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
        <p className="text-xs text-slate-400 mb-4">{frontLabel} → 点击翻牌查看 {backLabel}</p>

        {/* Flashcard */}
        <div className="flashcard w-full max-w-sm h-52" onClick={() => setIsFlipped(!isFlipped)}>
          <div className={`flashcard-inner w-full h-full ${isFlipped ? 'flipped' : ''}`}>
            {/* Front */}
            <div className="flashcard-front w-full h-full bg-white rounded-2xl shadow-md border border-slate-200 flex flex-col items-center justify-center p-6">
              <p className="text-2xl font-bold text-slate-800 text-center leading-relaxed">{front}</p>
              <p className="text-xs text-slate-400 mt-4">{frontLabel}</p>
            </div>
            {/* Back */}
            <div className="flashcard-back bg-blue-50 rounded-2xl shadow-md border border-blue-200 flex flex-col items-center justify-center p-6">
              <p className="text-xs text-slate-500 mb-2">{frontLabel}: {front}</p>
              <p className="text-2xl font-bold text-blue-700 text-center leading-relaxed">{back}</p>
              {current.note && <p className="text-xs text-slate-500 mt-3 italic">{current.note}</p>}
              <p className="text-xs text-blue-400 mt-4">{backLabel}</p>
            </div>
          </div>
        </div>

        {/* Buttons - show after flip */}
        {isFlipped ? (
          <div className="flex gap-3 mt-8 w-full max-w-sm">
            <button
              onClick={() => markFamiliarity('unknown')}
              className="flex-1 py-3 bg-red-50 border border-red-200 rounded-xl text-red-500 text-sm font-medium active:bg-red-100"
            >
              ✗ 不会
            </button>
            <button
              onClick={() => markFamiliarity('unsure')}
              className="flex-1 py-3 bg-yellow-50 border border-yellow-200 rounded-xl text-yellow-600 text-sm font-medium active:bg-yellow-100"
            >
              ~ 模糊
            </button>
            <button
              onClick={() => markFamiliarity('known')}
              className="flex-1 py-3 bg-green-50 border border-green-200 rounded-xl text-green-600 text-sm font-medium active:bg-green-100"
            >
              ✓ 熟悉
            </button>
          </div>
        ) : (
          <p className="mt-8 text-sm text-slate-400">点击卡片翻面</p>
        )}
      </div>
    </div>
  );
}
