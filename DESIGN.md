# 翻译官单词记忆 App — DESIGN.md

> 基于 PRD v1.0 + 4月5日 CEO 评审结论

## 一、产品定位（MVP 范围）

面向专业会议翻译官的**词汇复习 PWA**，P0 功能集：

| 功能 | 说明 |
|------|------|
| Word 导入 | 解析 .docx（表格/纯文字），预览确认后保存 |
| 闪卡复习 | 中→英（默认），支持反向，翻牌后标记熟悉度 |
| 熟悉度标记 | 3 档：unknown / unsure / known |
| 断点续刷 | 记录上次停在哪，下次从断点继续 |
| 词条增删改 | 内联编辑，不跳转新页 |
| 套管理 | 创建 / 重命名 / 归档 / 删除词汇集 |
| 全局搜索 | 跨套搜词，结果显示所属套+分类，可添加到当前套 |
| CSV 导出 | 可选是否带熟悉度字段 |

---

## 二、技术选型

| 层次 | 技术 | 理由 |
|------|------|------|
| 框架 | React 18 + Vite | 生态成熟，开发效率高，PWA 支持好 |
| UI 组件 | Tailwind CSS + shadcn/ui | 样式灵活，移动端友好 |
| 本地存储 | Dexie.js（IndexedDB 封装） | 离线优先，大数据量性能好 |
| Word 解析 | mammoth.js | 浏览器端直接解析 .docx，无需后端 |
| PWA | Vite PWA Plugin（Workbox） | Service Worker 缓存，离线可用 |
| 部署 | GitHub Pages / Vercel（静态） | 零后端，免费 |

> **注意**：技术栈从 Flutter 改为 React PWA（Flutter 需要 Android 编译工具链，沙箱环境搭建困难；React PWA 可在浏览器直接运行，同样可以"安装到手机主屏幕"）

---

## 三、项目结构

```
vocab-app/
├── src/
│   ├── db/
│   │   └── index.ts          # Dexie 数据库定义 + 操作
│   ├── components/
│   │   ├── FlashCard.tsx      # 闪卡复习组件
│   │   ├── WordList.tsx       # 词条列表（内联编辑）
│   │   ├── SetList.tsx        # 词汇集列表（首页）
│   │   ├── ImportWord.tsx     # Word 导入+预览
│   │   ├── SearchBar.tsx      # 全局搜索
│   │   └── ExportCSV.tsx      # CSV 导出
│   ├── pages/
│   │   ├── Home.tsx           # 首页：词汇集列表
│   │   ├── SetDetail.tsx      # 套详情：词条列表
│   │   └── Study.tsx          # 闪卡复习页
│   ├── App.tsx
│   └── main.tsx
├── public/
│   ├── manifest.json          # PWA manifest
│   └── icons/                 # App 图标
├── DESIGN.md
├── package.json
└── vite.config.ts
```

---

## 四、数据结构（IndexedDB）

```typescript
// 词汇集
interface WordSet {
  id: string;            // uuid
  name: string;          // "2024年WHO医疗大会"
  status: 'active' | 'archived';
  created_at: number;    // timestamp
}

// 分类（归属某个词汇集）
interface Category {
  id: string;
  set_id: string;
  name: string;
  order: number;
}

// 词条
interface Word {
  id: string;
  category_id: string;
  chinese: string;
  english: string;
  note?: string;
  familiarity: 'unknown' | 'unsure' | 'known';
  last_reviewed_at?: number;
}

// 学习进度（断点续刷）
interface StudyProgress {
  set_id: string;
  last_word_id: string;
  updated_at: number;
}
```

---

## 五、页面流程

```
首页（词汇集列表）
  ├── 新建套 → 导入 Word / 手动添加
  ├── 点击套 → 套详情（词条列表）
  │     ├── 内联编辑词条
  │     ├── 添加/删除词条
  │     ├── 全局搜索 → 借词到此套
  │     └── CSV 导出
  └── 长按套 → 重命名 / 归档 / 删除
  
闪卡复习（进入套后触发）
  ├── 从断点继续
  ├── 看中文 → 点击翻牌 → 看英文
  ├── 标记：✓ 熟悉 / ~ 模糊 / ✗ 不会
  ├── 可切换复习范围（全部 / 某分类 / 只刷不会的）
  └── 一轮结束 → 显示本次掌握进度
```

---

## 六、Word 解析逻辑

**支持格式：**
1. **表格+标题行**：标题 → Category，每行 → Word
2. **纯表格无标题**：所有词归入"默认分类"
3. **纯文字**：正则匹配 `中文——英文` 或 `中文-英文`

**第三列**：自动映射到 `note` 字段

**解析流程**：
1. mammoth.js 提取 HTML
2. 分析 `<table>` 和文字节点
3. 生成预览结构（分类+词条数量）
4. 用户确认 → 写入 IndexedDB

---

## 七、开发顺序（MVP）

1. **项目初始化** — Vite + React + Tailwind + Dexie 搭架子
2. **数据层** — db/index.ts，所有 CRUD 操作
3. **首页** — 词汇集列表 + 新建套
4. **套详情** — 词条列表 + 内联编辑 + 增删
5. **Word 导入** — mammoth 解析 + 预览确认
6. **闪卡复习** — 翻牌 + 熟悉度标记 + 断点续刷
7. **全局搜索** — 跨套搜索 + 借词
8. **CSV 导出**
9. **PWA 配置** — manifest + Service Worker

---

*设计文档 v1.0 — 2026-04-08*
