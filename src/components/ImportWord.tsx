import { useState, useRef } from 'react';
import mammoth from 'mammoth';
import { db } from '../db';

interface ImportWordProps {
  setId: string;
  onBack: () => void;
}

interface ParsedCategory {
  name: string;
  words: { chinese: string; english: string; note?: string }[];
}

export function ImportWord({ setId, onBack }: ImportWordProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedCategory[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);

  async function handleFile(file: File) {
    setLoading(true);
    setError('');
    setParsed(null);
    setFileName(file.name);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      const html = result.value;

      const div = document.createElement('div');
      div.innerHTML = html;

      const categories = parseHTML(div);
      if (categories.length === 0 || categories.every(c => c.words.length === 0)) {
        setError('未能识别到词条。请确认文档格式：支持表格（中文列/英文列）或「中文——英文」格式。');
      } else {
        setParsed(categories);
      }
    } catch {
      setError('解析失败，请确认上传的是 .docx 格式文件。');
    } finally {
      setLoading(false);
    }
  }

  function parseHTML(div: HTMLElement): ParsedCategory[] {
    const categories: ParsedCategory[] = [];

    // Strategy: look for tables, group by preceding heading
    const nodes = Array.from(div.childNodes);
    let currentCatName = '默认分类';
    let currentCat: ParsedCategory = { name: currentCatName, words: [] };

    for (const node of nodes) {
      if (!(node instanceof HTMLElement)) continue;
      const tag = node.tagName?.toLowerCase();

      // Headings become category names
      if (['h1', 'h2', 'h3', 'h4'].includes(tag)) {
        if (currentCat.words.length > 0) {
          categories.push(currentCat);
        }
        currentCatName = node.textContent?.trim() || '分类';
        currentCat = { name: currentCatName, words: [] };
        continue;
      }

      // Tables
      if (tag === 'table') {
        const rows = Array.from(node.querySelectorAll('tr'));
        if (rows.length === 0) continue;

        // Check if first row is a header
        const firstCells = Array.from(rows[0].querySelectorAll('td, th')).map(c => c.textContent?.trim() || '');
        const hasHeader = firstCells.some(c => ['中文', '英文', 'chinese', 'english', '词条'].includes(c.toLowerCase()));
        const startRow = hasHeader ? 1 : 0;

        for (let i = startRow; i < rows.length; i++) {
          const cells = Array.from(rows[i].querySelectorAll('td, th')).map(c => c.textContent?.trim() || '');
          if (cells.length >= 2 && cells[0] && cells[1]) {
            currentCat.words.push({
              chinese: cells[0],
              english: cells[1],
              note: cells[2] || undefined,
            });
          }
        }
        continue;
      }

      // Paragraph with dash pattern: 中文——English or 中文-English
      if (tag === 'p') {
        const text = node.textContent?.trim() || '';
        // Match patterns: 中文——English / 中文 - English / 中文：English
        const match = text.match(/^(.+?)\s*[-—–－:：]+\s*(.+)$/);
        if (match) {
          const [, zh, en] = match;
          if (zh && en && zh.length < 50 && en.length < 100) {
            currentCat.words.push({ chinese: zh.trim(), english: en.trim() });
          }
        }
      }
    }

    if (currentCat.words.length > 0) {
      categories.push(currentCat);
    }

    return categories;
  }

  async function confirmImport() {
    if (!parsed) return;
    setImporting(true);
    try {
      const existingCats = await db.categories.where('set_id').equals(setId).toArray();
      const baseOrder = existingCats.length;

      for (let i = 0; i < parsed.length; i++) {
        const cat = parsed[i];
        const catId = crypto.randomUUID();
        await db.categories.add({
          id: catId,
          set_id: setId,
          name: cat.name,
          order: baseOrder + i,
        });
        await db.words.bulkAdd(cat.words.map(w => ({
          id: crypto.randomUUID(),
          category_id: catId,
          chinese: w.chinese,
          english: w.english,
          note: w.note,
          familiarity: 'unknown' as const,
        })));
      }
      onBack();
    } catch {
      setError('导入失败，请重试');
    } finally {
      setImporting(false);
    }
  }

  const totalWords = parsed?.reduce((s, c) => s + c.words.length, 0) || 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-3 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-blue-500 text-sm">← 取消</button>
          <h1 className="text-base font-bold text-slate-800">导入 Word 文档</h1>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Format hint */}
        <div className="bg-blue-50 rounded-xl p-4 text-xs text-blue-700 space-y-1">
          <p className="font-medium">支持的文档格式：</p>
          <p>• 表格格式：第一列中文，第二列英文（第三列可选备注）</p>
          <p>• 标题+表格：用标题行作为分类名</p>
          <p>• 纯文字：「中文——英文」或「中文-英文」格式</p>
        </div>

        {/* File picker */}
        <input
          ref={fileRef}
          type="file"
          accept=".docx"
          className="hidden"
          onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={loading}
          className="w-full py-8 border-2 border-dashed border-slate-300 rounded-xl text-slate-500 text-sm hover:border-blue-400 hover:text-blue-500 transition-colors disabled:opacity-50"
        >
          {loading ? '⏳ 解析中...' : '📄 点击选择 .docx 文件'}
          {fileName && !loading && <p className="text-xs mt-1 text-slate-400">{fileName}</p>}
        </button>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Preview */}
        {parsed && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-slate-700">解析预览</h3>
              <span className="text-xs text-slate-500">共 {parsed.length} 个分类，{totalWords} 个词条</span>
            </div>
            {parsed.map((cat, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-700">{cat.name}</span>
                  <span className="text-xs text-slate-400">{cat.words.length} 词</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {cat.words.slice(0, 5).map((w, j) => (
                    <div key={j} className="px-4 py-2.5 flex justify-between items-start">
                      <span className="text-sm text-slate-700">{w.chinese}</span>
                      <span className="text-sm text-slate-500 text-right ml-4">{w.english}</span>
                    </div>
                  ))}
                  {cat.words.length > 5 && (
                    <div className="px-4 py-2 text-xs text-slate-400 text-center">
                      ...还有 {cat.words.length - 5} 个词条
                    </div>
                  )}
                </div>
              </div>
            ))}

            <button
              onClick={confirmImport}
              disabled={importing}
              className="w-full bg-blue-500 text-white py-3 rounded-xl font-medium text-sm disabled:opacity-50"
            >
              {importing ? '导入中...' : `✅ 确认导入 ${totalWords} 个词条`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
