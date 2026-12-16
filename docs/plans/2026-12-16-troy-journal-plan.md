# Troy Journal: Kế hoạch triển khai

> **Dành cho agent thực thi:** BẮT BUỘC dùng sub-skill superpowers:subagent-driven-development (khuyến nghị) hoặc superpowers:executing-plans để làm plan này theo từng task. Các bước dùng checkbox (`- [ ]`) để theo dõi tiến độ.

**Goal:** Trang nhật ký public song ngữ (Astro tĩnh, chạy trên Vercel). Trang hiển thị số liệu, bản đồ tiến trình, lưới contribution và các biểu đồ. Dữ liệu được đồng bộ tự động và an toàn từ repo private `ai-troy` bằng GitHub Action.

**Architecture:** Có hai phần.
- **Phần A** (repo `troy-journal`, public): site Astro 5 xuất static. Dữ liệu được kiểm tra bằng zod lúc build. Các hàm vẽ biểu đồ là hàm thuần trong `src/lib/` để test bằng vitest. Phần tương tác (tooltip, canvas) là script nhỏ chạy phía client.
- **Phần B** (repo `ai-troy`, private): một exporter Python chỉ xuất các trường có trong allowlist. Một validator độc lập kiểm tra trước khi đẩy. Một GitHub Action đẩy file `journal-data.json` sang repo public.

**Tech Stack:** Astro 5, TypeScript, zod 3 (qua `astro/zod`), vitest 2. Python 3.12, pytest. GitHub Actions. Vercel.

**Spec:** `docs/specs/2026-12-16-troy-journal-design.md` (trong repo này).
**Mockup:** `docs/design/home-mockup.html`. Mockup là chuẩn thị giác, các component phải tái tạo đúng style của nó.

## Global Constraints

- Song ngữ: `/` là tiếng Việt (mặc định), `/en/` là tiếng Anh. Bài viết nằm ở `src/content/journal/<slug>.vi.md` và `<slug>.en.md`. Nếu bài thiếu bản dịch thì hiện bản đang có, kèm nhãn "chưa dịch" hoặc "not translated yet".
- Bảng màu: `--bg #07090d`, card `rgba(19,25,35,.82)`, viền `#ffffff1c`, chữ `#dfe5ee`, chữ phụ `#8a94a3`, hổ phách `#f59e0b` / `#ffb347` / `#ffc46b`, cam `#ff8a3a`. Nhãn dùng font monospace, chữ in hoa, `letter-spacing: .1em`.
- Thang màu contribution (sequential, một sắc độ, 5 bậc): `#161c26 #4a3413 #8a5a12 #c98112 #ffb347`.
- Hiệu ứng luồng sáng: chồng nhiều nét với `globalCompositeOperation='lighter'`, không dùng blur filter. Phải tôn trọng `prefers-reduced-motion`.
- Breakpoint: bản đồ chuyển sang dọc khi rộng dưới 700px. Thẻ số liệu xếp 2 cột và biểu đồ xếp 1 cột khi rộng dưới 820px.
- `journal-data.json` chỉ chứa đúng các khóa nêu ở spec §4: `version, updated_at, started_at, plans, stats{plans_done, plans_total, tests_passed, tests_total, modules, days, history{tests_passed, modules}}, milestones, activity, tests_history`. Giới hạn: `n` từ 1 đến 20; mỗi chuỗi tối đa 120 ký tự; `history` tối đa 30 giá trị; `milestones` tối đa 50; `activity` tối đa 371 mục với `commits` từ 0 đến 500; `tests_history` tối đa 60 mục.
- Các mẫu bị cấm (validator phải fail nếu gặp): `/Users/`, `/home/`, `C:\`, email, `sk-`, `gho_`, `ghp_`, `AKIA`, chuỗi base64/hex dài từ 32 ký tự, `localhost`, địa chỉ IP, tên file có đuôi.
- Mọi chuỗi trong JSON phải có trong bảng ánh xạ cố định ở `scripts/journal_config.py`, hoặc khớp một trong các template mốc của bảng đó.
- Token: secret `JOURNAL_TOKEN` (fine-grained, chỉ có `Contents: RW` trên `troy-journal`).
- Bản nháp bài viết nằm ở `drafts/` (đã có trong `.gitignore`).
- Phần A làm trong `~/Downloads/troy-journal`. Phần B làm trong `~/Downloads/AI-TROY`, dùng `backend/.venv` có sẵn.

## Review Focus

1. **Có ngày không có commit nào.** Lưới vẫn đủ 53×7 ô, các ô đó có giá trị 0 chứ không bị thiếu ô. *Test: Task A3 (`fillDays`), Task B2 (`activity`).*
2. **Lần đồng bộ đầu tiên, khi chưa có `journal-data.json` cũ.** Exporter phải chạy được khi `--prev` không tồn tại. *Test: Task B2.*
3. **Commit message chứa đường dẫn hoặc email.** Những thông tin này không được lọt vào output. *Test: Task B2.*
4. **Chỉ có 1 điểm dữ liệu test (ngày đầu).** Biểu đồ đường không được chia cho 0 hay vẽ ra NaN. *Test: Task A3 (`linePath`).*
5. **Bài chỉ có bản tiếng Việt.** Trang `/en/` vẫn liệt kê bài đó, gắn cờ `translated=false`, và build không fail. *Test: Task A2 (`pickPosts`).*

---

## File Structure

**troy-journal (Phần A)**
```
package.json, astro.config.mjs, tsconfig.json, vitest.config.ts, vercel.json
.github/workflows/ci.yml
src/
  data/journal-data.json        # dữ liệu đồng bộ (bản mẫu lúc đầu)
  lib/schema.ts                 # zod schema + parseJournal()
  lib/i18n.ts                   # từ điển VI/EN + t()
  lib/posts.ts                  # pickPosts() thuần + getPosts(lang)
  lib/charts.ts                 # RAMP, level, fillDays, linePath, barRects (thuần)
  content.config.ts             # collection journal
  content/journal/*.vi.md|*.en.md
  layouts/Base.astro            # theme, nền, font
  components/{Header,StatCards,ProgressMap,ContributionGrid,TestsChart,CommitsChart,PostList,MilestoneList,Tooltip}.astro
  pages/index.astro, pages/en/index.astro
  pages/journal/[slug].astro, pages/en/journal/[slug].astro
  views/Home.astro, views/Post.astro
tests/{schema,posts,charts}.test.ts
```

**ai-troy (Phần B)**
```
scripts/journal_config.py      # PLANS, MILESTONES, template mốc
scripts/validate_journal.py    # validate(data) -> list[str]  (+ CLI)
scripts/export_journal.py      # build(...) -> dict           (+ CLI)
scripts/tests/test_validate_journal.py
scripts/tests/test_export_journal.py
.github/workflows/journal-sync.yml
```

---

## PHẦN A: troy-journal

### Task A1: Khởi tạo Astro + schema dữ liệu

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `vercel.json`, `src/lib/schema.ts`, `src/data/journal-data.json`, `tests/schema.test.ts`

**Interfaces:**
- Produces: `JournalSchema` (zod), `type Journal = z.infer<typeof JournalSchema>`, `parseJournal(raw: unknown): Journal` (ném lỗi nếu sai), `journal: Journal` (export mặc định từ `src/lib/schema.ts`, là dữ liệu đã được parse).

- [ ] **Step 1: Tạo cấu hình**

`package.json`:
```json
{
  "name": "troy-journal",
  "type": "module",
  "private": true,
  "scripts": {
    "dev": "astro dev",
    "build": "astro check && astro build",
    "preview": "astro preview",
    "test": "vitest run"
  },
  "dependencies": { "astro": "^5.1.0" },
  "devDependencies": { "@astrojs/check": "^0.9.4", "typescript": "^5.6.0", "vitest": "^2.1.0", "zod": "^3.23.0" }
}
```

`astro.config.mjs`:
```js
import { defineConfig } from 'astro/config';
export default defineConfig({
  output: 'static',
  i18n: { defaultLocale: 'vi', locales: ['vi', 'en'], routing: { prefixDefaultLocale: false } },
});
```

`tsconfig.json`:
```json
{ "extends": "astro/tsconfigs/strict", "include": [".astro/types.d.ts", "**/*"], "exclude": ["dist"] }
```

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
```

`vercel.json`:
```json
{ "framework": "astro", "buildCommand": "npm run build", "outputDirectory": "dist" }
```

Run: `npm install`
Expected: cài xong, không có lỗi.

- [ ] **Step 2: Dữ liệu mẫu** `src/data/journal-data.json`

```json
{
  "version": 1,
  "updated_at": "2026-12-16T10:00:00Z",
  "started_at": "2026-12-16",
  "plans": [
    { "n": 1, "name_vi": "Lõi phía sau", "name_en": "Core backend", "status": "done" },
    { "n": 2, "name_vi": "Màn Trò chuyện", "name_en": "Chat screen", "status": "active" },
    { "n": 3, "name_vi": "Trí nhớ", "name_en": "Memory", "status": "todo" },
    { "n": 4, "name_vi": "Giọng nói", "name_en": "Voice", "status": "todo" },
    { "n": 5, "name_vi": "Connectors", "name_en": "Connectors", "status": "todo" },
    { "n": 6, "name_vi": "Riêng tư + đánh giá", "name_en": "Privacy + eval", "status": "todo" }
  ],
  "stats": { "plans_done": 1, "plans_total": 6, "tests_passed": 41, "tests_total": 41, "modules": 8, "days": 1,
             "history": { "tests_passed": [35, 41], "modules": [8] } },
  "milestones": [
    { "date": "2026-12-16", "kind": "plan_done", "text_vi": "Plan 1 hoàn thành", "text_en": "Plan 1 complete" },
    { "date": "2026-12-16", "kind": "review_fixed", "text_vi": "Review: 4 lỗi quan trọng → đã sửa", "text_en": "Review: 4 important bugs → fixed" },
    { "date": "2026-12-16", "kind": "tests_changed", "text_vi": "Test: 35 → 41", "text_en": "Tests: 35 → 41" },
    { "date": "2026-12-16", "kind": "spec_approved", "text_vi": "Spec v1 được duyệt", "text_en": "Spec v1 approved" },
    { "date": "2026-12-16", "kind": "design_locked", "text_vi": "Chốt diện mạo", "text_en": "Visual identity locked" }
  ],
  "activity": [{ "date": "2026-12-16", "commits": 16 }],
  "tests_history": [{ "date": "2026-12-16", "passed": 41, "total": 41 }]
}
```

- [ ] **Step 3: Viết test thất bại** `tests/schema.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import raw from '../src/data/journal-data.json';
import { parseJournal } from '../src/lib/schema';

const clone = () => JSON.parse(JSON.stringify(raw));

describe('JournalSchema', () => {
  it('accepts the sample data', () => {
    expect(parseJournal(clone()).stats.tests_passed).toBe(41);
  });
  it('rejects unknown keys anywhere', () => {
    const a = clone(); a.secret = 'x';
    expect(() => parseJournal(a)).toThrow();
    const b = clone(); b.plans[0].path = '/tmp/x';
    expect(() => parseJournal(b)).toThrow();
  });
  it('rejects bad enums and out-of-range numbers', () => {
    const a = clone(); a.plans[0].status = 'weird';
    expect(() => parseJournal(a)).toThrow();
    const b = clone(); b.activity[0].commits = 9999;
    expect(() => parseJournal(b)).toThrow();
  });
});
```

- [ ] **Step 4: Chạy để thấy test FAIL**

Run: `npx vitest run tests/schema.test.ts`
Expected: FAIL, báo không tìm thấy `../src/lib/schema`.

- [ ] **Step 5: Cài đặt** `src/lib/schema.ts`

Dùng `zod` trực tiếp (thay vì `astro/zod`) để vitest chạy được độc lập với Astro.

```ts
import { z } from 'zod';
import raw from '../data/journal-data.json';

const Str = z.string().max(120);
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Int = (min: number, max: number) => z.number().int().min(min).max(max);

export const JournalSchema = z.object({
  version: z.literal(1),
  updated_at: z.string().datetime(),
  started_at: Day,
  plans: z.array(z.object({
    n: Int(1, 20), name_vi: Str, name_en: Str, status: z.enum(['done', 'active', 'todo']),
  }).strict()).max(20),
  stats: z.object({
    plans_done: Int(0, 20), plans_total: Int(0, 20),
    tests_passed: Int(0, 100000), tests_total: Int(0, 100000),
    modules: Int(0, 1000), days: Int(0, 10000),
    history: z.object({
      tests_passed: z.array(Int(0, 100000)).max(30),
      modules: z.array(Int(0, 1000)).max(30),
    }).strict(),
  }).strict(),
  milestones: z.array(z.object({
    date: Day, kind: z.enum(['plan_done', 'spec_approved', 'review_fixed', 'tests_changed', 'design_locked']),
    text_vi: Str, text_en: Str,
  }).strict()).max(50),
  activity: z.array(z.object({ date: Day, commits: Int(0, 500) }).strict()).max(371),
  tests_history: z.array(z.object({ date: Day, passed: Int(0, 100000), total: Int(0, 100000) }).strict()).max(60),
}).strict();

export type Journal = z.infer<typeof JournalSchema>;

export function parseJournal(input: unknown): Journal {
  return JournalSchema.parse(input);
}

export const journal: Journal = parseJournal(raw);
```

- [ ] **Step 6: Chạy để thấy test PASS**

Run: `npx vitest run tests/schema.test.ts`
Expected: 3 passed.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: astro scaffold and journal data schema"
```

---

### Task A2: i18n + bài viết

**Files:**
- Create: `src/lib/i18n.ts`, `src/lib/posts.ts`, `src/content.config.ts`, `src/content/journal/plan-1-core.vi.md`, `src/content/journal/plan-1-core.en.md`, `src/content/journal/finding-a-face.vi.md`, `tests/posts.test.ts`

**Interfaces:**
- Produces:
  - `type Lang = 'vi' | 'en'`
  - `t(lang: Lang, key: keyof typeof dict.vi): string`
  - `href(lang: Lang, path: string): string`: trả `/path` khi `lang` là `vi`, trả `/en/path` khi `lang` là `en`.
  - `type PostRef = { slug: string; lang: Lang; translated: boolean; title: string; date: Date; tag: string; summary: string; id: string }`
  - `pickPosts(entries: {id: string; data: {title: string; date: Date; tag: string; summary: string}}[], lang: Lang): PostRef[]`: hàm thuần. Nhóm bài theo slug (phần trước `.vi`/`.en`), ưu tiên bản đúng ngôn ngữ, nếu không có thì dùng bản còn lại với `translated: false`. Kết quả sắp theo ngày giảm dần.
  - `getPosts(lang: Lang): Promise<PostRef[]>`

- [ ] **Step 1: Viết test thất bại** `tests/posts.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import { pickPosts } from '../src/lib/posts';

const e = (id: string, date: string) => ({ id, data: { title: id, date: new Date(date), tag: 'Plan 1', summary: 's' } });

describe('pickPosts', () => {
  const entries = [e('a.vi', '2026-12-16'), e('a.en', '2026-12-16'), e('b.vi', '2026-12-17')];
  it('prefers the requested language', () => {
    const vi = pickPosts(entries, 'vi');
    expect(vi.map(p => p.id)).toEqual(['b.vi', 'a.vi']);
    expect(vi.every(p => p.translated)).toBe(true);
  });
  it('falls back to the other language and flags it', () => {   // Review Focus #5
    const en = pickPosts(entries, 'en');
    expect(en.map(p => [p.slug, p.lang, p.translated])).toEqual([['b', 'vi', false], ['a', 'en', true]]);
  });
});
```

- [ ] **Step 2: Chạy để thấy test FAIL**

Run: `npx vitest run tests/posts.test.ts`
Expected: FAIL, báo không tìm thấy module.

- [ ] **Step 3: Cài đặt**

`src/lib/i18n.ts`:
```ts
export type Lang = 'vi' | 'en';
export const dict = {
  vi: {
    brand: 'Troy · Development Journal', title: 'Hành trình xây dựng Troy',
    inProgress: 'Đang làm', plansDone: 'Plan hoàn thành', tests: 'Test đạt', modules: 'Thành phần',
    moduleUnit: 'module', days: 'Ngày phát triển', dayUnit: 'ngày', map: 'Bản đồ tiến trình',
    activity: 'Hoạt động phát triển · 12 tháng', less: 'Ít', more: 'Nhiều', commitUnit: 'commit',
    testsOverTime: 'Số test đạt theo thời gian', testsUnit: 'test đạt',
    commitsPerDay: 'Commit mỗi ngày · 30 ngày', today: 'hôm nay',
    journal: 'Nhật ký', milestones: 'Mốc tự động', notTranslated: 'chưa dịch', back: '← Về trang chính',
    updated: 'Cập nhật', date: 'Ngày', value: 'Giá trị',
  },
  en: {
    brand: 'Troy · Development Journal', title: 'Building Troy',
    inProgress: 'In progress', plansDone: 'Plans done', tests: 'Tests passing', modules: 'Components',
    moduleUnit: 'modules', days: 'Days building', dayUnit: 'days', map: 'Progress map',
    activity: 'Development activity · 12 months', less: 'Less', more: 'More', commitUnit: 'commits',
    testsOverTime: 'Passing tests over time', testsUnit: 'tests passing',
    commitsPerDay: 'Commits per day · 30 days', today: 'today',
    journal: 'Journal', milestones: 'Auto milestones', notTranslated: 'not translated yet', back: '← Back to home',
    updated: 'Updated', date: 'Date', value: 'Value',
  },
} as const;
export type Key = keyof typeof dict.vi;
export const t = (lang: Lang, key: Key): string => dict[lang][key];
export const href = (lang: Lang, path: string) => (lang === 'vi' ? '' : '/en') + '/' + path.replace(/^\//, '');
export const locale = (lang: Lang) => (lang === 'vi' ? 'vi-VN' : 'en-US');
```

`src/lib/posts.ts`:
```ts
import type { Lang } from './i18n';

export type PostData = { title: string; date: Date; tag: string; summary: string };
export type PostRef = PostData & { slug: string; lang: Lang; translated: boolean; id: string };

export function pickPosts(entries: { id: string; data: PostData }[], lang: Lang): PostRef[] {
  const bySlug = new Map<string, Partial<Record<Lang, { id: string; data: PostData }>>>();
  for (const e of entries) {
    const m = e.id.match(/^(.*)\.(vi|en)$/);
    if (!m) continue;
    const [, slug, l] = m as unknown as [string, string, Lang];
    bySlug.set(slug, { ...(bySlug.get(slug) ?? {}), [l]: e });
  }
  const out: PostRef[] = [];
  for (const [slug, v] of bySlug) {
    const other: Lang = lang === 'vi' ? 'en' : 'vi';
    const e = v[lang] ?? v[other]!;
    const l: Lang = v[lang] ? lang : other;
    out.push({ ...e.data, slug, lang: l, translated: l === lang, id: e.id });
  }
  return out.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export async function getPosts(lang: Lang): Promise<PostRef[]> {
  const { getCollection } = await import('astro:content');
  return pickPosts(await getCollection('journal'), lang);
}
```

`src/content.config.ts`:
```ts
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const journal = defineCollection({
  loader: glob({
    pattern: '*.md',
    base: './src/content/journal',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),   // giữ "slug.vi" / "slug.en"
  }),
  schema: z.object({ title: z.string(), date: z.coerce.date(), tag: z.string(), summary: z.string() }),
});

export const collections = { journal };
```

Thêm bài viết. Nội dung là bản nháp do Claude soạn, người dùng sẽ duyệt ở bước review plan.

`src/content/journal/plan-1-core.vi.md`:
```markdown
---
title: "Lõi của Troy đã chạy: nạp tài liệu, tìm kiếm, trả lời có trích nguồn"
date: 2026-12-16
tag: "Plan 1"
summary: "12 nhiệm vụ, 41 test. Một review độc lập bắt được 4 lỗi quan trọng — trong đó có việc từ phổ biến như “là”, “của” khiến Troy tưởng đã tìm thấy tài liệu."
---

Plan 1 dựng phần lõi phía sau của Troy: đọc tài liệu trên máy, chia đoạn theo tiêu đề, tạo embedding, lưu vào kho vector và trả lời câu hỏi kèm trích nguồn.

## Những gì đã chạy
- Nạp file và thư mục theo dõi, bỏ qua file không đổi.
- Hàng đợi tiến trình: tối đa 2 việc cùng lúc, tự thử lại, tạm dừng khi đang trò chuyện.
- Tìm kiếm kết hợp ngữ nghĩa + từ khoá.
- Trò chuyện qua WebSocket, phát sự kiện để khối cầu đổi trạng thái.

## Điều học được
Review cuối phát hiện: chỉ cần trùng một từ phổ biến như “là” là tìm theo từ khoá đã “thấy” tài liệu — Troy sẽ trích nguồn không liên quan. Giờ việc “tìm thấy” do độ tương đồng ngữ nghĩa quyết định; từ khoá chỉ giúp xếp hạng.
```

`src/content/journal/plan-1-core.en.md`:
```markdown
---
title: "Troy's core runs: ingest, search, answers with citations"
date: 2026-12-16
tag: "Plan 1"
summary: "12 tasks, 41 tests. An independent review caught 4 important bugs — including common words like “là” making Troy think it had found something."
---

Plan 1 built Troy's backend core: reading local documents, chunking them by heading, embedding, storing them in a vector store, and answering questions with citations.

## What works
- Ingesting files and watched folders, skipping unchanged files.
- A job queue: at most 2 jobs at once, automatic retries, paused while chatting.
- Hybrid semantic + keyword search.
- Chat over WebSocket, emitting events that drive the orb's state.

## What we learned
The final review found that a single shared stopword such as “là” (“is”) made keyword search “find” a document, so Troy would cite irrelevant sources. Now semantic similarity decides whether anything was found; keywords only help ranking.
```

`src/content/journal/finding-a-face.vi.md`:
```markdown
---
title: "Tìm diện mạo: từ đường viền SVG cứng tới năng lượng phát sáng"
date: 2026-12-16
tag: "Design"
summary: "9 phiên bản mockup trong một ngày — WebGL, SVG, rồi Canvas. Bài học: ánh sáng mượt đến từ chồng lớp, không phải bộ lọc blur."
---

Troy cần một “gương mặt”: một khối cầu năng lượng phản ứng khi giao tiếp. Chúng tôi đi qua WebGL (quá to, lệch khung), SVG (nét nhưng cứng và lag vì blur filter), rồi Canvas 2D với nhiều nét chồng cộng sáng — vừa mượt vừa nhẹ.
```
Lưu ý: bài `finding-a-face` cố ý chỉ có bản tiếng Việt, để làm fixture cho trường hợp thiếu bản dịch.

- [ ] **Step 4: Chạy để thấy test PASS**

Run: `npx vitest run tests/posts.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: i18n dictionary, journal collection and post picking"
```

---

### Task A3: Hàm biểu đồ thuần

**Files:**
- Create: `src/lib/charts.ts`, `tests/charts.test.ts`

**Interfaces:**
- Produces:
  - `RAMP: readonly string[]` (5 màu)
  - `level(c: number): 0|1|2|3|4`. Ngưỡng: 0 là 0; 1–2 là 1; 3–5 là 2; 6–9 là 3; từ 10 trở lên là 4.
  - `fillDays(activity: {date: string; commits: number}[], end: string, days = 371): {date: string; commits: number}[]`: dãy ngày liên tục kết thúc ở `end`, cắt phần đầu để ngày đầu tiên là Chủ nhật. Ngày không có dữ liệu có `commits = 0`.
  - `type Box = { w: number; h: number; l: number; b: number; t: number; r: number }`
  - `linePath(values: number[], max: number, box: Box): { d: string; area: string; pts: [number, number][] }`
  - `barRects(values: number[], max: number, box: Box): { x: number; y: number; w: number; h: number }[]`
  - `niceMax(values: number[], floor = 10): number`: làm tròn lên bội số của 5, tối thiểu bằng `floor`.

- [ ] **Step 1: Viết test thất bại** `tests/charts.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import { level, fillDays, linePath, barRects, niceMax } from '../src/lib/charts';

const box = { w: 520, h: 170, l: 30, b: 22, t: 8, r: 8 };

describe('charts', () => {
  it('level thresholds', () => {
    expect([0, 1, 2, 3, 5, 6, 9, 10, 99].map(level)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
  it('fillDays zero-fills and starts on Sunday', () => {       // Review Focus #1
    const out = fillDays([{ date: '2026-12-16', commits: 5 }, { date: '2026-12-10', commits: 2 }], '2026-12-16');
    expect(new Date(out[0].date + 'T00:00:00Z').getUTCDay()).toBe(0);
    expect(out.at(-1)).toEqual({ date: '2026-12-16', commits: 5 });
    expect(out.find(d => d.date === '2026-12-10')!.commits).toBe(2);
    expect(out.find(d => d.date === '2026-12-11')!.commits).toBe(0);
    expect(out.length).toBeGreaterThanOrEqual(365);
    expect(out.length).toBeLessThanOrEqual(371);
  });
  it('linePath with a single point has no NaN', () => {         // Review Focus #4
    const r = linePath([41], 50, box);
    expect(r.d).not.toMatch(/NaN|Infinity/);
    expect(r.pts).toHaveLength(1);
  });
  it('linePath spans the plot width', () => {
    const r = linePath([0, 50], 50, box);
    expect(r.pts[0]).toEqual([30, 148]);
    expect(r.pts[1]).toEqual([512, 8]);
  });
  it('barRects heights scale and zero stays zero', () => {
    const r = barRects([0, 10], 10, box);
    expect(r[0].h).toBe(0);
    expect(r[1].h).toBe(140);
  });
  it('niceMax', () => {
    expect(niceMax([3, 4])).toBe(10);
    expect(niceMax([41])).toBe(45);
  });
});
```

- [ ] **Step 2: Chạy để thấy test FAIL**

Run: `npx vitest run tests/charts.test.ts`
Expected: FAIL, báo không tìm thấy module.

- [ ] **Step 3: Cài đặt** `src/lib/charts.ts`

```ts
export const RAMP = ['#161c26', '#4a3413', '#8a5a12', '#c98112', '#ffb347'] as const;

export function level(c: number): 0 | 1 | 2 | 3 | 4 {
  return c <= 0 ? 0 : c < 3 ? 1 : c < 6 ? 2 : c < 10 ? 3 : 4;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function fillDays(activity: { date: string; commits: number }[], end: string, days = 371) {
  const map = new Map(activity.map(a => [a.date, a.commits]));
  const endD = new Date(end + 'T00:00:00Z');
  const out: { date: string; commits: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endD); d.setUTCDate(d.getUTCDate() - i);
    out.push({ date: iso(d), commits: map.get(iso(d)) ?? 0 });
  }
  while (out.length && new Date(out[0].date + 'T00:00:00Z').getUTCDay() !== 0) out.shift();
  return out;
}

export type Box = { w: number; h: number; l: number; b: number; t: number; r: number };

const yOf = (v: number, max: number, box: Box) => box.h - box.b - (max > 0 ? v / max : 0) * (box.h - box.b - box.t);

export function linePath(values: number[], max: number, box: Box) {
  const span = box.w - box.l - box.r;
  const step = values.length > 1 ? span / (values.length - 1) : 0;
  const pts = values.map((v, i) => [box.l + (values.length > 1 ? i * step : span), yOf(v, max, box)] as [number, number]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
  const base = box.h - box.b;
  const area = pts.length ? `${d}L${pts.at(-1)![0]} ${base}L${pts[0][0]} ${base}Z` : '';
  return { d, area, pts };
}

export function barRects(values: number[], max: number, box: Box) {
  const bw = (box.w - box.l - box.r) / Math.max(1, values.length);
  const base = box.h - box.b;
  return values.map((v, i) => {
    const y = yOf(v, max, box);
    return { x: box.l + i * bw + 1, y, w: Math.max(1, bw - 2), h: base - y };
  });
}

export function niceMax(values: number[], floor = 10) {
  return Math.max(floor, Math.ceil(Math.max(0, ...values) / 5) * 5);
}
```

Ghi chú: với một điểm dữ liệu duy nhất, `linePath` đặt điểm ở mép phải (vị trí "hiện tại"). Vì vậy test "single point" chỉ kiểm tra rằng không xuất hiện NaN. `niceMax([41])` cho `ceil(41/5)*5 = 45`.

- [ ] **Step 4: Chạy để thấy test PASS**

Run: `npx vitest run tests/charts.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: pure chart helpers (ramp, days grid, line, bars)"
```

---

### Task A4: Layout, components và trang

**Files:**
- Create: `src/layouts/Base.astro`, `src/components/Header.astro`, `src/components/StatCards.astro`, `src/components/ProgressMap.astro`, `src/components/ContributionGrid.astro`, `src/components/TestsChart.astro`, `src/components/CommitsChart.astro`, `src/components/PostList.astro`, `src/components/MilestoneList.astro`, `src/components/Tooltip.astro`, `src/views/Home.astro`, `src/views/Post.astro`, `src/pages/index.astro`, `src/pages/en/index.astro`, `src/pages/journal/[slug].astro`, `src/pages/en/journal/[slug].astro`

**Interfaces:**
- Consumes: `journal` (A1), `t, href, locale, Lang` (A2), `getPosts, PostRef` (A2), `RAMP, level, fillDays, linePath, barRects, niceMax` (A3)
- Produces: các trang `/`, `/en/`, `/journal/<slug>/`, `/en/journal/<slug>/`

- [ ] **Step 1: Layout + Tooltip**

`src/layouts/Base.astro`:
```astro
---
import type { Lang } from '../lib/i18n';
interface Props { lang: Lang; title: string }
const { lang, title } = Astro.props;
---
<!doctype html>
<html lang={lang}>
<head>
  <meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>{title}</title>
  <meta name="description" content="Troy — development journal" />
</head>
<body><div class="wrap"><slot /></div></body>
</html>
<style is:global>
  :root{--bg:#07090d;--card:rgba(19,25,35,.82);--line:#ffffff1c;--txt:#dfe5ee;--mut:#8a94a3;--amb:#f59e0b;--amb2:#ffc46b}
  *{box-sizing:border-box}
  html,body{margin:0;background:var(--bg);color:var(--txt);font-family:Inter,system-ui,sans-serif}
  body{background:radial-gradient(ellipse 60% 50% at 50% 30%,#18233a 0%,#0c111a 55%,var(--bg) 100%);min-height:100vh}
  body::before{content:"";position:fixed;inset:0;pointer-events:none;background-image:linear-gradient(#ffffff06 1px,transparent 1px),linear-gradient(90deg,#ffffff06 1px,transparent 1px);background-size:60px 60px}
  a{color:inherit;text-decoration:none}
  .mono{font-family:ui-monospace,Menlo,monospace;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--mut)}
  .wrap{max-width:1180px;margin:0 auto;padding:28px 24px 60px;position:relative}
  .glass{background:var(--card);border:1px solid var(--line);border-radius:12px;backdrop-filter:blur(12px);box-shadow:0 10px 40px #0007,inset 0 1px 0 #ffffff12}
  .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .tip{position:fixed;pointer-events:none;background:#0b0f16f2;border:1px solid #ffffff26;border-radius:8px;padding:7px 10px;font-size:12px;color:var(--txt);display:none;z-index:50;box-shadow:0 8px 24px #000a}
  .tip b{color:#fff;font-weight:500}
</style>
```

`src/components/Tooltip.astro`. Mọi phần tử có thuộc tính `data-tip` đều hiện tooltip:
```astro
<div class="tip" id="tip" role="status" aria-live="polite"></div>
<script>
  const tip = document.getElementById('tip')!;
  document.addEventListener('mousemove', (e) => {
    const el = (e.target as HTMLElement).closest('[data-tip]') as HTMLElement | null;
    if (!el) { tip.style.display = 'none'; return; }
    tip.innerHTML = el.dataset.tip!;
    tip.style.display = 'block';
    tip.style.left = Math.min(innerWidth - 200, e.clientX + 14) + 'px';
    tip.style.top = e.clientY + 14 + 'px';
  });
</script>
```
`data-tip` chỉ chứa chuỗi do chính site sinh ra từ số và ngày, nên dùng `innerHTML` là an toàn.

- [ ] **Step 2: Header + StatCards**

`src/components/Header.astro`:
```astro
---
import { t, href, type Lang } from '../lib/i18n';
import { journal } from '../lib/schema';
interface Props { lang: Lang; path?: string }
const { lang, path = '' } = Astro.props;
const active = journal.plans.find(p => p.status === 'active');
---
<header>
  <div>
    <a href={href(lang, '')} class="mono">{t(lang, 'brand')}</a>
    <h1>{t(lang, 'title')}</h1>
    {active && <div class="mono"><span class="dot"></span>{t(lang, 'inProgress')} · Plan {active.n}/{journal.stats.plans_total} — {lang === 'vi' ? active.name_vi : active.name_en}</div>}
  </div>
  <nav class="lang" aria-label="Language">
    <a href={href('vi', path)} class:list={[{ on: lang === 'vi' }]} hreflang="vi">VI</a>
    <a href={href('en', path)} class:list={[{ on: lang === 'en' }]} hreflang="en">EN</a>
  </nav>
</header>
<style>
  header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap}
  h1{font-weight:300;font-size:34px;margin:0 0 6px;color:#fff}
  .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--amb);box-shadow:0 0 10px var(--amb);margin-right:6px}
  .lang{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#0c1016}
  .lang a{color:var(--mut);padding:8px 14px}
  .lang a.on{color:#fff;background:#ffffff10;box-shadow:inset 0 -2px 0 var(--amb)}
</style>
```

`src/components/StatCards.astro`:
```astro
---
import { t, type Lang } from '../lib/i18n';
import { journal } from '../lib/schema';
interface Props { lang: Lang }
const { lang } = Astro.props;
const s = journal.stats;
const spark = (vals: number[]) => { const m = Math.max(1, ...vals); return vals.slice(-8).map(v => Math.max(3, Math.round(v / m * 22))); };
const cards = [
  { k: 'plansDone', n: s.plans_done, of: `/ ${s.plans_total}`, bars: [s.plans_done] },
  { k: 'tests', n: s.tests_passed, of: `/ ${s.tests_total}`, bars: s.history.tests_passed },
  { k: 'modules', n: s.modules, of: t(lang, 'moduleUnit'), bars: s.history.modules },
  { k: 'days', n: s.days, of: t(lang, 'dayUnit'), bars: [s.days] },
] as const;
---
<section class="stats">
  {cards.map(c => (
    <div class="glass stat">
      <div class="mono">{t(lang, c.k)}</div>
      <div class="n">{c.n}<small>{c.of}</small></div>
      <div class="bars" aria-hidden="true">{spark([...c.bars]).map(h => <i style={`height:${h}px`} />)}</div>
    </div>
  ))}
</section>
<style>
  .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:28px 0}
  .stat{padding:14px 16px}
  .n{font-size:32px;font-weight:300;color:#fff;margin-top:6px}
  .n small{font-size:13px;color:var(--mut);margin-left:6px}
  .bars{display:flex;gap:2px;align-items:flex-end;height:22px;float:right;margin-top:-26px}
  .bars i{width:2px;background:#ffffff70;display:block;border-radius:1px}
  .bars i:last-child{background:#ff8a3a}
  @media(max-width:820px){.stats{grid-template-columns:repeat(2,1fr)}}
</style>
```

- [ ] **Step 3: ProgressMap** (canvas client, chép kỹ thuật vẽ từ mockup `docs/design/home-mockup.html`)

`src/components/ProgressMap.astro`:
```astro
---
import { t, type Lang } from '../lib/i18n';
import { journal } from '../lib/schema';
interface Props { lang: Lang }
const { lang } = Astro.props;
const plans = journal.plans.map(p => ({ n: p.n, name: lang === 'vi' ? p.name_vi : p.name_en, s: p.status }));
---
<section class="glass map" data-plans={JSON.stringify(plans)}>
  <div class="mono label">{t(lang, 'map')}</div>
  <canvas aria-hidden="true"></canvas>
  <ol class="sr-only">{plans.map(p => <li>Plan {p.n}: {p.name} — {p.s}</li>)}</ol>
  {plans.map(p => (
    <div class:list={['glass', 'node', p.s]}>
      <span class="mono">Plan {p.n} · {p.s === 'done' ? '✓' : p.s === 'active' ? '●' : '○'}</span><b>{p.name}</b>
    </div>
  ))}
</section>
<style>
  .map{position:relative;height:300px;padding:14px 16px;overflow:hidden}
  .label{position:relative;z-index:2}
  canvas{position:absolute;inset:0;width:100%;height:100%}
  .node{position:absolute;transform:translate(-50%,-50%);width:150px;padding:10px 12px;font-size:12.5px;z-index:2}
  .node b{display:block;font-weight:400;color:#fff;font-size:13.5px;margin-top:3px}
  .done{border-color:#f59e0b66}.active{border-color:#fff8;box-shadow:0 0 30px #f59e0b33}.todo{opacity:.55}
  @media(max-width:700px){.map{height:520px}}
</style>
<script>
  const map = document.querySelector<HTMLElement>('.map')!;
  const cv = map.querySelector('canvas')!, ctx = cv.getContext('2d')!;
  const plans: { s: string }[] = JSON.parse(map.dataset.plans!);
  const nodes = [...map.querySelectorAll<HTMLElement>('.node')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, pos: [number, number][] = [];
  function place() {
    const r = map.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const narrow = W < 700, k = plans.length - 1 || 1;
    pos = plans.map((_, i) => narrow ? [W / 2, 70 + i * ((H - 100) / k)] : [90 + i * ((W - 180) / k), H / 2 + (i % 2 ? 38 : -38)]);
    nodes.forEach((n, i) => { n.style.left = pos[i][0] + 'px'; n.style.top = pos[i][1] + 'px'; });
  }
  addEventListener('resize', place); place();
  const wave = (t: number, s: number) => Math.sin(t * .9 + s) * .55 + Math.sin(t * 1.7 + s * 2.3) * .3;
  const strands: { i: number; seed: number; amp: number; off: number; t: number }[] = [];
  for (let i = 0; i < plans.length - 1; i++) for (let k = 0; k < 6; k++)
    strands.push({ i, seed: Math.random() * 99, amp: 6 + Math.random() * 14, off: (k - 2.5) * 5, t: Math.random() });
  const GLOW: [number, number][] = [[18, .03], [9, .06], [4, .12], [1.8, .3], [.6, .95]];
  let T = 0, last = performance.now();
  function frame(now: number) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt * 2.2;
    ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const s of strands) {
      const [x0, y0] = pos[s.i], [x1, y1] = pos[s.i + 1], live = plans[s.i].s === 'done';
      const a = wave(T * .6, s.seed) * s.amp, b = wave(T * .5, s.seed + 3) * s.amp, mx = (x0 + x1) / 2;
      const c1: [number, number] = [mx + a, y0 + s.off + b], c2: [number, number] = [mx - a, y1 + s.off - b];
      const p = new Path2D(); p.moveTo(x0, y0); p.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], x1, y1);
      const rgb = live ? '255,190,100' : '140,160,200', al = live ? 1 : .35;
      for (const [w, o] of GLOW) { ctx.lineWidth = w; ctx.strokeStyle = `rgba(${rgb},${o * al})`; ctx.stroke(p); }
      if (live && !reduce) {
        s.t = (s.t + dt * .18) % 1; const t = s.t, u = 1 - t;
        const x = u*u*u*x0 + 3*u*u*t*c1[0] + 3*u*t*t*c2[0] + t*t*t*x1, y = u*u*u*y0 + 3*u*u*t*c1[1] + 3*u*t*t*c2[1] + t*t*t*y1;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
        g.addColorStop(0, `rgba(255,255,255,${Math.sin(t * Math.PI)})`); g.addColorStop(1, 'rgba(255,200,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
      }
    }
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
</script>
```

- [ ] **Step 4: ContributionGrid, TestsChart, CommitsChart**

`src/components/ContributionGrid.astro`:
```astro
---
import { t, locale, type Lang } from '../lib/i18n';
import { journal } from '../lib/schema';
import { RAMP, level, fillDays } from '../lib/charts';
interface Props { lang: Lang }
const { lang } = Astro.props;
const end = journal.updated_at.slice(0, 10);
const days = fillDays(journal.activity, end);
const total = days.reduce((s, d) => s + d.commits, 0);
const fmt = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString(locale(lang), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
---
<section class="glass heat">
  <div class="mono head"><span>{t(lang, 'activity')}</span><span>{total} {t(lang, 'commitUnit')}</span></div>
  <div class="grid7" role="img" aria-label={`${t(lang, 'activity')}: ${total} ${t(lang, 'commitUnit')}`}>
    {days.map(d => { const l = level(d.commits); return (
      <i style={`background:${RAMP[l]}${l ? `;box-shadow:0 0 ${l * 2}px ${RAMP[l]}88` : ''}`}
         data-tip={`<b>${d.commits}</b> ${t(lang, 'commitUnit')} · ${fmt(d.date)}`} />
    ); })}
  </div>
  <div class="legend mono"><span>{t(lang, 'less')}</span>{RAMP.map(c => <i style={`background:${c}`} />)}<span>{t(lang, 'more')}</span></div>
</section>
<style>
  .heat{padding:14px 16px;margin-top:14px;overflow-x:auto}
  .head{display:flex;justify-content:space-between;gap:12px}
  .grid7{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,11px);gap:3px;margin-top:12px;width:max-content}
  .grid7 i,.legend i{width:11px;height:11px;border-radius:2px;display:block}
  .legend{display:flex;gap:3px;align-items:center;justify-content:flex-end;margin-top:10px}
  .legend span{margin:0 4px}
</style>
```

`src/components/TestsChart.astro`:
```astro
---
import { t, locale, type Lang } from '../lib/i18n';
import { journal } from '../lib/schema';
import { linePath, niceMax } from '../lib/charts';
interface Props { lang: Lang }
const { lang } = Astro.props;
const box = { w: 520, h: 170, l: 30, b: 22, t: 8, r: 8 };
const pts = journal.tests_history;
const vals = pts.map(p => p.passed);
const max = niceMax(vals);
const { d, area, pts: xy } = linePath(vals, max, box);
const grid = [0, max / 2, max];
const y = (v: number) => box.h - box.b - (v / max) * (box.h - box.b - box.t);
const fmt = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString(locale(lang), { day: '2-digit', month: 'short', timeZone: 'UTC' });
const colW = xy.length > 1 ? (xy[1][0] - xy[0][0]) : 40;
---
<section class="glass chart">
  <div class="mono">{t(lang, 'testsOverTime')}</div>
  <svg viewBox={`0 0 ${box.w} ${box.h}`} preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="tg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffb347" stop-opacity=".28" /><stop offset="1" stop-color="#ffb347" stop-opacity="0" /></linearGradient></defs>
    {grid.map(g => <><line x1={box.l} x2={box.w} y1={y(g)} y2={y(g)} stroke="#ffffff14" /><text x={box.l - 6} y={y(g) + 3} text-anchor="end" class="ax">{g}</text></>)}
    {area && <path d={area} fill="url(#tg)" />}
    <path d={d} fill="none" stroke="#ffb347" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
    {xy.length > 0 && <>
      <circle cx={xy.at(-1)![0]} cy={xy.at(-1)![1]} r="4" fill="#ffb347" stroke="#131923" stroke-width="2" />
      <text x={xy.at(-1)![0] - 6} y={xy.at(-1)![1] - 10} text-anchor="end" class="lab">{vals.at(-1)}</text>
    </>}
    {xy.map(([x], i) => <rect x={x - colW / 2} y="0" width={colW} height={box.h} fill="transparent"
       data-tip={`<b>${pts[i].passed}</b>/${pts[i].total} ${t(lang, 'testsUnit')} · ${fmt(pts[i].date)}`} />)}
  </svg>
  <table class="sr-only"><caption>{t(lang, 'testsOverTime')}</caption><tr><th>{t(lang, 'date')}</th><th>{t(lang, 'value')}</th></tr>
    {pts.map(p => <tr><td>{p.date}</td><td>{p.passed}/{p.total}</td></tr>)}</table>
</section>
<style>
  .chart{padding:14px 16px}
  svg{width:100%;height:170px;display:block;margin-top:8px;overflow:visible}
  .ax{fill:#6f7888;font:10px ui-monospace,Menlo,monospace}
  .lab{fill:#dfe5ee;font:11px Inter,system-ui}
</style>
```

`src/components/CommitsChart.astro`:
```astro
---
import { t, locale, type Lang } from '../lib/i18n';
import { journal } from '../lib/schema';
import { fillDays, barRects, niceMax } from '../lib/charts';
interface Props { lang: Lang }
const { lang } = Astro.props;
const box = { w: 520, h: 170, l: 30, b: 22, t: 8, r: 0 };
const days = fillDays(journal.activity, journal.updated_at.slice(0, 10), 30 + 6).slice(-30);
const vals = days.map(d => d.commits);
const max = niceMax(vals);
const rects = barRects(vals, max, box);
const y = (v: number) => box.h - box.b - (v / max) * (box.h - box.b - box.t);
const fmt = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString(locale(lang), { day: '2-digit', month: 'short', timeZone: 'UTC' });
---
<section class="glass chart">
  <div class="mono">{t(lang, 'commitsPerDay')}</div>
  <svg viewBox={`0 0 ${box.w} ${box.h}`} preserveAspectRatio="none" aria-hidden="true">
    {[0, max / 2, max].map(g => <><line x1={box.l} x2={box.w} y1={y(g)} y2={y(g)} stroke="#ffffff14" /><text x={box.l - 6} y={y(g) + 3} text-anchor="end" class="ax">{g}</text></>)}
    {rects.map((r, i) => r.h > 0 && <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="2" fill={i === rects.length - 1 ? '#ff8a3a' : '#ffb347'} fill-opacity={i === rects.length - 1 ? 1 : .75} />)}
    {rects.map((r, i) => <rect x={r.x - 1} y={box.t} width={r.w + 2} height={box.h - box.b - box.t} fill="transparent"
       data-tip={`<b>${days[i].commits}</b> ${t(lang, 'commitUnit')} · ${fmt(days[i].date)}`} />)}
    <text x={box.w} y={box.h - 4} text-anchor="end" class="ax">{t(lang, 'today')}</text>
  </svg>
  <table class="sr-only"><caption>{t(lang, 'commitsPerDay')}</caption><tr><th>{t(lang, 'date')}</th><th>{t(lang, 'value')}</th></tr>
    {days.map(d => <tr><td>{d.date}</td><td>{d.commits}</td></tr>)}</table>
</section>
<style>
  .chart{padding:14px 16px}
  svg{width:100%;height:170px;display:block;margin-top:8px;overflow:visible}
  .ax{fill:#6f7888;font:10px ui-monospace,Menlo,monospace}
</style>
```
`fillDays(..., 36)` lấy 36 ngày rồi `.slice(-30)`. Lấy dư 6 ngày vì `fillDays` có thể cắt tối đa 6 ngày đầu để dãy bắt đầu từ Chủ nhật.

- [ ] **Step 5: PostList, MilestoneList, các view và trang**

`src/components/PostList.astro`:
```astro
---
import { t, href, locale, type Lang } from '../lib/i18n';
import type { PostRef } from '../lib/posts';
interface Props { lang: Lang; posts: PostRef[] }
const { lang, posts } = Astro.props;
const fmt = (d: Date) => d.toLocaleDateString(locale(lang), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
---
<section class="glass">
  <div class="sec mono"><span>{t(lang, 'journal')}</span><span>{posts.length}</span></div>
  {posts.map(p => (
    <a class="post" href={href(lang, `journal/${p.slug}/`)}>
      <div class="mono"><span class="tag">{p.tag}</span> · {fmt(p.date)}{!p.translated && <span class="nt"> · {t(lang, 'notTranslated')}</span>}</div>
      <h3 lang={p.lang}>{p.title}</h3><p lang={p.lang}>{p.summary}</p>
    </a>
  ))}
</section>
<style>
  .sec{padding:14px 16px 6px;display:flex;justify-content:space-between}
  .post{display:block;padding:16px 18px;border-bottom:1px solid #ffffff0d}
  .post:last-child{border-bottom:0}.post:hover{background:#ffffff06}
  h3{margin:6px 0 4px;font-weight:400;color:#fff;font-size:17px}
  p{margin:0;color:#aab3c2;font-size:13.5px;line-height:1.55}
  .tag{color:var(--amb2)}.nt{color:#ff8a3a}
</style>
```

`src/components/MilestoneList.astro`:
```astro
---
import { t, type Lang } from '../lib/i18n';
import { journal } from '../lib/schema';
interface Props { lang: Lang }
const { lang } = Astro.props;
const color = { plan_done: '#ffc46b', review_fixed: '#ff6a4a', tests_changed: '#ffffff', spec_approved: '#ffb35c', design_locked: '#7f97c4' } as const;
---
<section class="glass">
  <div class="sec mono"><span>{t(lang, 'milestones')}</span><span>{t(lang, 'updated')} {journal.updated_at.slice(0, 10)}</span></div>
  {journal.milestones.map(m => (
    <div class="ms"><span class="d" style={`background:${color[m.kind]};box-shadow:0 0 8px ${color[m.kind]}`} />
      <span>{lang === 'vi' ? m.text_vi : m.text_en}</span><span class="mono">{m.date.slice(5).split('-').reverse().join('.')}</span></div>
  ))}
</section>
<style>
  .sec{padding:14px 16px 6px;display:flex;justify-content:space-between}
  .ms{padding:10px 16px;display:flex;gap:12px;align-items:center;font-size:13px;border-bottom:1px solid #ffffff0a}
  .d{width:8px;height:8px;border-radius:50%;flex:none}
  .ms .mono{margin-left:auto}
</style>
```

`src/views/Home.astro`:
```astro
---
import Base from '../layouts/Base.astro';
import Header from '../components/Header.astro';
import StatCards from '../components/StatCards.astro';
import ProgressMap from '../components/ProgressMap.astro';
import ContributionGrid from '../components/ContributionGrid.astro';
import TestsChart from '../components/TestsChart.astro';
import CommitsChart from '../components/CommitsChart.astro';
import PostList from '../components/PostList.astro';
import MilestoneList from '../components/MilestoneList.astro';
import Tooltip from '../components/Tooltip.astro';
import { t, type Lang } from '../lib/i18n';
import { getPosts } from '../lib/posts';
interface Props { lang: Lang }
const { lang } = Astro.props;
const posts = await getPosts(lang);
---
<Base lang={lang} title={`${t(lang, 'title')} — Troy`}>
  <Header lang={lang} />
  <StatCards lang={lang} />
  <ProgressMap lang={lang} />
  <ContributionGrid lang={lang} />
  <div class="charts"><TestsChart lang={lang} /><CommitsChart lang={lang} /></div>
  <div class="cols"><PostList lang={lang} posts={posts} /><MilestoneList lang={lang} /></div>
  <Tooltip />
</Base>
<style>
  .charts{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
  .cols{display:grid;grid-template-columns:1.6fr 1fr;gap:14px;margin-top:14px}
  @media(max-width:820px){.charts,.cols{grid-template-columns:1fr}}
</style>
```

`src/views/Post.astro`:
```astro
---
import Base from '../layouts/Base.astro';
import Header from '../components/Header.astro';
import { render } from 'astro:content';
import { t, href, locale, type Lang } from '../lib/i18n';
import type { PostRef } from '../lib/posts';
interface Props { lang: Lang; post: PostRef; entry: any }
const { lang, post, entry } = Astro.props;
const { Content } = await render(entry);
---
<Base lang={lang} title={`${post.title} — Troy`}>
  <Header lang={lang} path={`journal/${post.slug}/`} />
  <article class="glass">
    <div class="mono"><span class="tag">{post.tag}</span> · {post.date.toLocaleDateString(locale(lang), { timeZone: 'UTC' })}
      {!post.translated && <span class="nt"> · {t(lang, 'notTranslated')}</span>}</div>
    <h1 lang={post.lang}>{post.title}</h1>
    <div class="body" lang={post.lang}><Content /></div>
    <a class="mono back" href={href(lang, '')}>{t(lang, 'back')}</a>
  </article>
</Base>
<style>
  article{margin-top:28px;padding:28px 32px;max-width:760px}
  h1{font-weight:300;color:#fff;font-size:28px;margin:10px 0 18px}
  .body{line-height:1.75;color:#cfd6df;font-size:15.5px}
  .body :global(h2){font-weight:400;color:#fff;font-size:19px;margin-top:28px}
  .tag{color:var(--amb2)}.nt{color:#ff8a3a}.back{display:inline-block;margin-top:24px}
</style>
```

`src/pages/index.astro`:
```astro
---
import Home from '../views/Home.astro';
---
<Home lang="vi" />
```

`src/pages/en/index.astro`:
```astro
---
import Home from '../../views/Home.astro';
---
<Home lang="en" />
```

`src/pages/journal/[slug].astro`:
```astro
---
import { getCollection } from 'astro:content';
import Post from '../../views/Post.astro';
import { pickPosts } from '../../lib/posts';
export async function getStaticPaths() {
  const all = await getCollection('journal');
  return pickPosts(all, 'vi').map(post => ({ params: { slug: post.slug }, props: { post, entry: all.find(e => e.id === post.id) } }));
}
const { post, entry } = Astro.props;
---
<Post lang="vi" post={post} entry={entry} />
```

`src/pages/en/journal/[slug].astro`:
```astro
---
import { getCollection } from 'astro:content';
import Post from '../../../views/Post.astro';
import { pickPosts } from '../../../lib/posts';
export async function getStaticPaths() {
  const all = await getCollection('journal');
  return pickPosts(all, 'en').map(post => ({ params: { slug: post.slug }, props: { post, entry: all.find(e => e.id === post.id) } }));
}
const { post, entry } = Astro.props;
---
<Post lang="en" post={post} entry={entry} />
```

- [ ] **Step 6: Build + chạy test**

Run: `npm run build && npm test`
Expected:
- `astro check` báo 0 errors.
- `dist/index.html`, `dist/en/index.html`, `dist/journal/plan-1-core/index.html`, `dist/en/journal/finding-a-face/index.html` đều tồn tại. Trang `en` của `finding-a-face` có chứa chuỗi "not translated yet".
- vitest: 11 passed.

Kiểm tra nhanh:
```bash
ls dist/index.html dist/en/index.html dist/journal/plan-1-core/index.html dist/en/journal/finding-a-face/index.html
grep -c "not translated yet" dist/en/journal/finding-a-face/index.html
```
Expected: cả 4 file đều có; lệnh `grep` trả về số lớn hơn hoặc bằng 1.

- [ ] **Step 7: So với mockup**

Run: `npm run preview`. Mở `http://localhost:4321/` và `/en/`, rồi đặt cạnh `docs/design/home-mockup.html` để so sánh. Kiểm tra: chuyển VI/EN, tooltip hiện trên lưới contribution và trên hai biểu đồ, bố cục ở độ rộng 390px (bản đồ chuyển sang dọc, biểu đồ xếp 1 cột), và khi bật "reduce motion" trong macOS thì bản đồ đứng yên.

- [ ] **Step 8: Commit**

```bash
git add -A && git commit -m "feat: dashboard components, bilingual pages and post views"
```

---

### Task A5: CI + Vercel

**Files:**
- Create: `.github/workflows/ci.yml`, `README.md`

- [ ] **Step 1: CI**

`.github/workflows/ci.yml`:
```yaml
name: ci
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm test
      - run: npm run build
```

`README.md`:
```markdown
# Troy — Development Journal

Nhật ký công khai về quá trình xây dựng **Troy**, trợ lý AI cá nhân (RAG + LLM).
A public journal of building **Troy**, a personal AI assistant.

- Số liệu trong `src/data/journal-data.json` được đồng bộ tự động — đừng sửa tay.
- Bài viết: `src/content/journal/<slug>.vi.md` và `<slug>.en.md`.
- `npm run dev` · `npm test` · `npm run build`
```

- [ ] **Step 2: Commit + push**

```bash
git add -A && git commit -m "ci: test and build on push; readme"
git push
```
Expected: GitHub Actions `ci` báo xanh.

- [ ] **Step 3: Vercel (người dùng làm)**

Người dùng vào vercel.com, chọn New Project, import `tuannvdata/troy-journal`, giữ preset Astro, rồi Deploy. Sau đó người dùng báo lại URL `*.vercel.app`.
Expected: trang chủ hiện ra đúng như bản `npm run preview`.

---

## PHẦN B: ai-troy (đồng bộ)

### Task B1: Cấu hình + validator

**Files (trong `~/Downloads/AI-TROY`):**
- Create: `scripts/__init__.py`, `scripts/journal_config.py`, `scripts/validate_journal.py`, `scripts/tests/__init__.py`, `scripts/tests/test_validate_journal.py`

**Interfaces:**
- Produces:
  - `PLANS: list[dict]`: mỗi phần tử có `n`, `name_vi`, `name_en`, `status`, `plan_file`. `plan_file` là tên file plan trong `docs/superpowers/plans/`, hoặc `None`. Trường này **không** được xuất ra JSON.
  - `MILESTONE_TEMPLATES: dict[str, tuple[str, str]]`: map từ kind sang cặp template `(vi, en)`. Placeholder được phép: `{n}`, `{a}`, `{b}`, tất cả đều là số nguyên.
  - `MILESTONES: list[dict]`: mỗi phần tử có `date`, `kind`, `args: dict[str, int]`. Đây là các mốc ghi tay.
  - `render_milestone(m) -> dict` trả `{date, kind, text_vi, text_en}`.
  - `validate(data: dict) -> list[str]`: danh sách **tên quy tắc** bị vi phạm. Danh sách rỗng nghĩa là hợp lệ. Thông báo lỗi không bao giờ chứa giá trị.
  - CLI: `python -m scripts.validate_journal <file>` thoát với mã 0 khi hợp lệ, mã 1 khi không hợp lệ, và in ra tên các quy tắc bị vi phạm.

- [ ] **Step 1: Viết test thất bại** `scripts/tests/test_validate_journal.py`

```python
import copy, json, pytest
from scripts.validate_journal import validate
from scripts.journal_config import PLANS, render_milestone

def good():
    return {
        "version": 1, "updated_at": "2026-12-16T10:00:00Z", "started_at": "2026-12-16",
        "plans": [{k: p[k] for k in ("n", "name_vi", "name_en", "status")} for p in PLANS],
        "stats": {"plans_done": 1, "plans_total": 6, "tests_passed": 41, "tests_total": 41, "modules": 8, "days": 1,
                  "history": {"tests_passed": [35, 41], "modules": [8]}},
        "milestones": [render_milestone({"date": "2026-12-16", "kind": "tests_changed", "args": {"a": 35, "b": 41}})],
        "activity": [{"date": "2026-12-16", "commits": 16}],
        "tests_history": [{"date": "2026-12-16", "passed": 41, "total": 41}],
    }

def test_good_passes():
    assert validate(good()) == []

@pytest.mark.parametrize("bad", [
    "/Users/someone/x", "/home/u/x", "C:\\x", "me@example.com", "sk-abcdefghijklmnop", "gho_abcdefghijkl",
    "ghp_abcdefghijkl", "AKIAABCDEFGHIJKLMNOP", "a" * 8 + "0123456789abcdef0123456789abcdef", "localhost",
    "10.0.0.1", "notes.md", "engine.py",
])
def test_sensitive_patterns_rejected(bad):
    d = good(); d["milestones"][0]["text_vi"] = bad
    errs = validate(d)
    assert errs and all(bad not in e for e in errs)   # có lỗi, và lỗi không lặp lại giá trị

def test_unknown_key_rejected():
    d = good(); d["stats"]["path"] = 1
    assert "schema" in " ".join(validate(d))

def test_unknown_string_rejected():
    d = good(); d["plans"][0]["name_vi"] = "Tên lạ"
    assert "unknown_string" in validate(d)

def test_limits():
    d = good(); d["activity"] = [{"date": "2026-12-16", "commits": 501}]
    assert validate(d)
    d = good(); d["tests_history"] = d["tests_history"] * 61
    assert validate(d)
```

- [ ] **Step 2: Chạy để thấy test FAIL**

Run: `backend/.venv/bin/pytest scripts/tests/test_validate_journal.py -q`
Expected: FAIL, báo `ModuleNotFoundError: scripts.validate_journal`.

- [ ] **Step 3: Cài đặt**

`scripts/__init__.py` và `scripts/tests/__init__.py`: file rỗng.

`scripts/journal_config.py`:
```python
"""Nguồn sự thật DUY NHẤT cho mọi chuỗi được phép xuất sang repo public troy-journal.
Cập nhật 'status' khi một plan xong; thêm mốc tay vào MILESTONES."""

PLANS = [
    {"n": 1, "name_vi": "Lõi phía sau", "name_en": "Core backend", "status": "done",
     "plan_file": "2026-12-16-troy-plan-1-core-backend.md"},
    {"n": 2, "name_vi": "Màn Trò chuyện", "name_en": "Chat screen", "status": "active", "plan_file": None},
    {"n": 3, "name_vi": "Trí nhớ", "name_en": "Memory", "status": "todo", "plan_file": None},
    {"n": 4, "name_vi": "Giọng nói", "name_en": "Voice", "status": "todo", "plan_file": None},
    {"n": 5, "name_vi": "Connectors", "name_en": "Connectors", "status": "todo", "plan_file": None},
    {"n": 6, "name_vi": "Riêng tư + đánh giá", "name_en": "Privacy + eval", "status": "todo", "plan_file": None},
]

MILESTONE_TEMPLATES = {
    "plan_done": ("Plan {n} hoàn thành", "Plan {n} complete"),
    "spec_approved": ("Spec v{n} được duyệt", "Spec v{n} approved"),
    "review_fixed": ("Review: {n} lỗi quan trọng → đã sửa", "Review: {n} important bugs → fixed"),
    "tests_changed": ("Test: {a} → {b}", "Tests: {a} → {b}"),
    "design_locked": ("Chốt diện mạo", "Visual identity locked"),
}

MILESTONES = [
    {"date": "2026-12-16", "kind": "design_locked", "args": {}},
    {"date": "2026-12-16", "kind": "spec_approved", "args": {"n": 1}},
    {"date": "2026-12-16", "kind": "review_fixed", "args": {"n": 4}},
    {"date": "2026-12-16", "kind": "plan_done", "args": {"n": 1}},
]

def render_milestone(m: dict) -> dict:
    vi, en = MILESTONE_TEMPLATES[m["kind"]]
    args = {k: int(v) for k, v in m["args"].items()}
    return {"date": m["date"], "kind": m["kind"], "text_vi": vi.format(**args), "text_en": en.format(**args)}
```

`scripts/validate_journal.py`:
```python
import json, re, sys
from scripts.journal_config import PLANS, MILESTONE_TEMPLATES

FORBIDDEN = {
    "abs_path": re.compile(r"(/Users/|/home/|[A-Za-z]:\\)"),
    "email": re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"),
    "key_like": re.compile(r"(sk-|gho_|ghp_|AKIA)[A-Za-z0-9]"),
    "long_token": re.compile(r"[A-Za-z0-9+/=_-]{32,}"),
    "host": re.compile(r"localhost|\b\d{1,3}(\.\d{1,3}){3}\b"),
    "filename": re.compile(r"\b[\w-]+\.(md|py|ts|tsx|js|json|toml|ya?ml|txt|env|db)\b"),
}
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TS = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")

def _known_strings() -> set[str]:
    s = set()
    for p in PLANS:
        s |= {p["name_vi"], p["name_en"]}
    return s

def _template_res() -> list[re.Pattern]:
    out = []
    for vi, en in MILESTONE_TEMPLATES.values():
        for tpl in (vi, en):
            out.append(re.compile("^" + re.sub(r"\\\{\w+\\\}", r"\\d+", re.escape(tpl)) + "$"))
    return out

def _int(v, lo, hi):
    return isinstance(v, int) and not isinstance(v, bool) and lo <= v <= hi

def _keys(obj, keys) -> bool:
    return isinstance(obj, dict) and set(obj) == set(keys)

def _schema(d) -> list[str]:
    e = []
    if not _keys(d, ["version", "updated_at", "started_at", "plans", "stats", "milestones", "activity", "tests_history"]):
        return ["schema:top"]
    if d["version"] != 1 or not TS.match(str(d["updated_at"])) or not DAY.match(str(d["started_at"])):
        e.append("schema:header")
    if not isinstance(d["plans"], list) or len(d["plans"]) > 20 or not all(
            _keys(p, ["n", "name_vi", "name_en", "status"]) and _int(p["n"], 1, 20)
            and p["status"] in ("done", "active", "todo") for p in d["plans"]):
        e.append("schema:plans")
    s = d["stats"]
    if not (_keys(s, ["plans_done", "plans_total", "tests_passed", "tests_total", "modules", "days", "history"])
            and all(_int(s[k], 0, 100000) for k in ("plans_done", "plans_total", "tests_passed", "tests_total", "modules", "days"))
            and _keys(s["history"], ["tests_passed", "modules"])
            and all(isinstance(s["history"][k], list) and len(s["history"][k]) <= 30
                    and all(_int(v, 0, 100000) for v in s["history"][k]) for k in ("tests_passed", "modules"))):
        e.append("schema:stats")
    if not isinstance(d["milestones"], list) or len(d["milestones"]) > 50 or not all(
            _keys(m, ["date", "kind", "text_vi", "text_en"]) and DAY.match(str(m["date"]))
            and m["kind"] in MILESTONE_TEMPLATES for m in d["milestones"]):
        e.append("schema:milestones")
    if not isinstance(d["activity"], list) or len(d["activity"]) > 371 or not all(
            _keys(a, ["date", "commits"]) and DAY.match(str(a["date"])) and _int(a["commits"], 0, 500) for a in d["activity"]):
        e.append("schema:activity")
    if not isinstance(d["tests_history"], list) or len(d["tests_history"]) > 60 or not all(
            _keys(t, ["date", "passed", "total"]) and DAY.match(str(t["date"]))
            and _int(t["passed"], 0, 100000) and _int(t["total"], 0, 100000) for t in d["tests_history"]):
        e.append("schema:tests_history")
    return e

def _strings(d):
    for p in d.get("plans", []):
        if isinstance(p, dict):
            yield p.get("name_vi"), "plan"; yield p.get("name_en"), "plan"
    for m in d.get("milestones", []):
        if isinstance(m, dict):
            yield m.get("text_vi"), "ms"; yield m.get("text_en"), "ms"

def validate(d) -> list[str]:
    errs = _schema(d)
    blob = json.dumps(d, ensure_ascii=False)
    errs += [f"forbidden:{name}" for name, rx in FORBIDDEN.items() if rx.search(blob)]
    known, tpls = _known_strings(), _template_res()
    for s, kind in _strings(d):
        if not isinstance(s, str) or len(s) > 120:
            errs.append("string_length"); continue
        if kind == "plan" and s not in known:
            errs.append("unknown_string")
        if kind == "ms" and not any(r.match(s) for r in tpls):
            errs.append("unknown_string")
    return sorted(set(errs))

if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        problems = validate(json.load(f))
    for p in problems:
        print(f"journal validation failed: {p}")
    sys.exit(1 if problems else 0)
```
Lưu ý về `forbidden:long_token`: JSON hợp lệ không có chuỗi nào dài từ 32 ký tự liền mà toàn chữ và số. Ngày, số và văn bản tiếng Việt đều có dấu cách hoặc dấu gạch. Nếu `test_good_passes` fail vì quy tắc này, phải tìm ra chuỗi nào trong dữ liệu `good()` gây khớp; **không** được nới regex.

- [ ] **Step 4: Chạy để thấy test PASS**

Run: `backend/.venv/bin/pytest scripts/tests/test_validate_journal.py -q`
Expected: 17 passed (1 + 13 tham số + 3).

- [ ] **Step 5: Commit**

```bash
git add scripts && git commit -m "feat(journal): allowlist config and validator for public journal data"
```

---

### Task B2: Exporter

**Files:**
- Create: `scripts/export_journal.py`, `scripts/tests/test_export_journal.py`

**Interfaces:**
- Consumes: `PLANS`, `MILESTONES`, `render_milestone`, `validate`
- Produces:
  - `activity(repo: Path, end: date, days=371) -> list[dict]`: chỉ gồm các ngày **có** commit (ngày trống do site tự điền số 0). Đếm theo `git log --format=%cs`.
  - `module_count(backend: Path) -> int`: số thư mục con của `backend/troy` có file `__init__.py`.
  - `test_counts(backend: Path) -> tuple[int, int]`: chạy `pytest -m "not slow" -q --tb=no -p no:cacheprovider` và parse số passed/failed/error ra cặp (passed, total). Nếu không parse được thì trả `(0, 0)`.
  - `build(repo: Path, backend: Path, prev: dict | None, now: datetime, tests: tuple[int,int] | None = None) -> dict`. Tham số `tests` dùng để tiêm giá trị khi test, nếu `None` thì gọi `test_counts`.
  - CLI: `python -m scripts.export_journal --repo . --backend backend --prev <path> --out <path>`. Nếu `--prev` không tồn tại thì coi như `None`.

- [ ] **Step 1: Viết test thất bại** `scripts/tests/test_export_journal.py`

```python
import json, os, subprocess
from datetime import datetime, timezone, date
from pathlib import Path
from scripts.export_journal import activity, module_count, build
from scripts.validate_journal import validate

def git(repo, *a, env=None):
    subprocess.run(["git", "-C", str(repo), *a], check=True, capture_output=True, env={**os.environ, **(env or {})})

def mk_repo(tmp_path):
    r = tmp_path / "repo"; r.mkdir()
    git(r, "init", "-q"); git(r, "config", "user.email", "x@y.z"); git(r, "config", "user.name", "x")
    for day, msg in [("2026-12-10", "secret /Users/me/notes.md me@mail.com"), ("2026-12-16", "a"), ("2026-12-16", "b")]:
        (r / f"f{msg[:1]}{day}").write_text(msg)
        git(r, "add", "-A")
        git(r, "commit", "-q", "-m", msg, env={"GIT_COMMITTER_DATE": f"{day}T12:00:00Z", "GIT_AUTHOR_DATE": f"{day}T12:00:00Z"})
    return r

def test_activity_counts_days(tmp_path):
    r = mk_repo(tmp_path)
    act = activity(r, date(2026, 12, 16))
    assert act == [{"date": "2026-12-10", "commits": 1}, {"date": "2026-12-16", "commits": 2}]

def test_module_count(tmp_path):
    b = tmp_path / "backend" / "troy"
    for m in ("a", "b"): (b / m).mkdir(parents=True); (b / m / "__init__.py").write_text("")
    (b / "notamodule").mkdir()
    assert module_count(tmp_path / "backend") == 2

def test_build_first_run_valid_and_no_leaks(tmp_path):          # Review Focus #2, #3
    r = mk_repo(tmp_path)
    (tmp_path / "backend" / "troy" / "x").mkdir(parents=True); (tmp_path / "backend" / "troy" / "x" / "__init__.py").write_text("")
    now = datetime(2026, 12, 16, 10, tzinfo=timezone.utc)
    d = build(r, tmp_path / "backend", None, now, tests=(41, 41))
    assert validate(d) == []
    blob = json.dumps(d)
    assert "secret" not in blob and "/Users/" not in blob and "@" not in blob
    assert d["started_at"] == "2026-12-10" and d["stats"]["days"] == 7
    assert d["tests_history"] == [{"date": "2026-12-16", "passed": 41, "total": 41}]

def test_build_appends_history_and_adds_tests_changed(tmp_path):
    r = mk_repo(tmp_path)
    (tmp_path / "backend" / "troy").mkdir(parents=True)
    prev = build(r, tmp_path / "backend", None, datetime(2026, 12, 15, tzinfo=timezone.utc), tests=(35, 35))
    prev["tests_history"] = [{"date": f"2026-10-{i:02d}", "passed": 1, "total": 1} for i in range(1, 31)] * 2
    d = build(r, tmp_path / "backend", prev, datetime(2026, 12, 16, tzinfo=timezone.utc), tests=(41, 41))
    assert len(d["tests_history"]) == 60 and d["tests_history"][-1]["passed"] == 41
    assert any(m["kind"] == "tests_changed" and m["text_en"] == "Tests: 35 → 41" for m in d["milestones"])
    assert validate(d) == []
```

- [ ] **Step 2: Chạy để thấy test FAIL**

Run: `backend/.venv/bin/pytest scripts/tests/test_export_journal.py -q`
Expected: FAIL, báo `ModuleNotFoundError`.

- [ ] **Step 3: Cài đặt** `scripts/export_journal.py`

```python
import argparse, json, re, subprocess, sys
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from scripts.journal_config import PLANS, MILESTONES, render_milestone

def _git(repo: Path, *args) -> str:
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True).stdout

def activity(repo: Path, end: date, days: int = 371) -> list[dict]:
    start = end - timedelta(days=days - 1)
    counts = Counter(l.strip() for l in _git(repo, "log", "--format=%cs").splitlines() if l.strip())
    return [{"date": d, "commits": min(c, 500)} for d, c in sorted(counts.items())
            if start.isoformat() <= d <= end.isoformat()]

def first_commit_day(repo: Path) -> str:
    return _git(repo, "log", "--reverse", "--format=%cs").splitlines()[0].strip()

def module_count(backend: Path) -> int:
    root = backend / "troy"
    return sum(1 for p in root.iterdir() if p.is_dir() and (p / "__init__.py").exists()) if root.exists() else 0

def test_counts(backend: Path) -> tuple[int, int]:
    py = backend / ".venv" / "bin" / "python"
    exe = str(py) if py.exists() else sys.executable
    out = subprocess.run([exe, "-m", "pytest", "-m", "not slow", "-q", "--tb=no", "-p", "no:cacheprovider"],
                         cwd=backend, capture_output=True, text=True).stdout
    tail = out.strip().splitlines()[-1] if out.strip() else ""
    n = {k: int(v) for v, k in re.findall(r"(\d+) (passed|failed|error|errors)", tail)}
    passed = n.get("passed", 0)
    total = passed + n.get("failed", 0) + n.get("error", 0) + n.get("errors", 0)
    return passed, total

def build(repo: Path, backend: Path, prev: dict | None, now: datetime, tests=None) -> dict:
    today = now.date()
    passed, total = tests if tests is not None else test_counts(backend)
    mods = module_count(backend)
    started = first_commit_day(repo)
    prev = prev or {}
    plans = [{k: p[k] for k in ("n", "name_vi", "name_en", "status")} for p in PLANS]

    th = [t for t in prev.get("tests_history", []) if t["date"] != today.isoformat()]
    th = (th + [{"date": today.isoformat(), "passed": passed, "total": total}])[-60:]

    ph = prev.get("stats", {}).get("history", {})
    hist_t = (ph.get("tests_passed", []) + [passed])[-30:]
    hist_m = (ph.get("modules", []) + [mods])[-30:]

    milestones = [render_milestone(m) for m in MILESTONES]
    auto = [m for m in prev.get("milestones", []) if m["kind"] == "tests_changed"]
    prev_passed = prev.get("stats", {}).get("tests_passed")
    if prev_passed is not None and prev_passed != passed:
        auto.append(render_milestone({"date": today.isoformat(), "kind": "tests_changed", "args": {"a": prev_passed, "b": passed}}))
    milestones = sorted(milestones + auto, key=lambda m: m["date"], reverse=True)[:50]

    return {
        "version": 1,
        "updated_at": now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "started_at": started,
        "plans": plans,
        "stats": {"plans_done": sum(p["status"] == "done" for p in plans), "plans_total": len(plans),
                  "tests_passed": passed, "tests_total": total, "modules": mods,
                  "days": (today - date.fromisoformat(started)).days + 1,
                  "history": {"tests_passed": hist_t, "modules": hist_m}},
        "milestones": milestones,
        "activity": activity(repo, today),
        "tests_history": th,
    }

def check_plans(repo: Path) -> None:
    active = [p for p in PLANS if p["status"] == "active"]
    if len(active) > 1:
        raise SystemExit("journal config: more than one active plan")
    for p in PLANS:
        if p["status"] == "done" and not (p["plan_file"] and (repo / "docs/superpowers/plans" / p["plan_file"]).exists()):
            raise SystemExit(f"journal config: plan {p['n']} marked done without plan file")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default="."); ap.add_argument("--backend", default="backend")
    ap.add_argument("--prev"); ap.add_argument("--out", required=True)
    a = ap.parse_args()
    repo = Path(a.repo).resolve()
    check_plans(repo)
    prev = json.loads(Path(a.prev).read_text(encoding="utf-8")) if a.prev and Path(a.prev).exists() else None
    data = build(repo, Path(a.backend).resolve(), prev, datetime.now(timezone.utc))
    Path(a.out).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
```

- [ ] **Step 4: Chạy để thấy test PASS**

Run: `backend/.venv/bin/pytest scripts/tests -q`
Expected: 21 passed.

- [ ] **Step 5: Chạy thật trên repo** (dùng dữ liệu thật, chưa đẩy đi đâu)

```bash
backend/.venv/bin/python -m scripts.export_journal --repo . --backend backend --out /tmp/journal-data.json
backend/.venv/bin/python -m scripts.validate_journal /tmp/journal-data.json && echo VALID
```
Expected: in ra `VALID`. File có `tests_passed` bằng 41 (hoặc nhiều hơn).

- [ ] **Step 6: Commit**

```bash
git add scripts && git commit -m "feat(journal): exporter for public journal data"
```

---

### Task B3: GitHub Action + token + lần đồng bộ đầu

**Files:**
- Create: `.github/workflows/journal-sync.yml`

- [ ] **Step 1: Workflow**

```yaml
name: journal-sync
on:
  push:
    branches: [main]
  workflow_dispatch:
concurrency: { group: journal-sync, cancel-in-progress: true }
jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-python@v5
        with: { python-version: "3.12" }
      - name: Install backend deps (without docling to keep CI light)
        run: |
          python -m pip install -q fastapi "uvicorn[standard]" sqlmodel lancedb pyarrow httpx anthropic watchdog keyring python-multipart pytest pytest-asyncio
          python -m pip install -q -e backend --no-deps
      - uses: actions/checkout@v4
        with:
          repository: tuannvdata/troy-journal
          token: ${{ secrets.JOURNAL_TOKEN }}
          path: journal
      - name: Export
        run: python -m scripts.export_journal --repo . --backend backend --prev journal/src/data/journal-data.json --out "$RUNNER_TEMP/journal-data.json"
      - name: Validate (fails closed)
        run: python -m scripts.validate_journal "$RUNNER_TEMP/journal-data.json"
      - name: Publish if changed
        working-directory: journal
        run: |
          cp "$RUNNER_TEMP/journal-data.json" src/data/journal-data.json
          if git diff --quiet; then echo "no changes"; exit 0; fi
          git config user.name "troy-journal-bot"
          git config user.email "troy-journal-bot@users.noreply.github.com"
          git add src/data/journal-data.json
          git commit -m "chore(data): sync from ai-troy"
          git push
```
Lưu ý: test chạy bằng `sys.executable`, vì trên CI không có `backend/.venv`. Đã xử lý trong `test_counts`.

- [ ] **Step 2: Token (người dùng làm)**

1. Vào GitHub, chọn Settings → Developer settings → Fine-grained tokens → Generate. Chọn **Only select repositories** và chọn `troy-journal`. Quyền: **Contents: Read and write**. Đặt hạn 1 năm.
2. Lưu token vào secret `JOURNAL_TOKEN` của `tuannvdata/ai-troy` bằng lệnh `gh secret set JOURNAL_TOKEN -R tuannvdata/ai-troy` (lệnh sẽ hỏi để dán token).

- [ ] **Step 3: Commit + push + kiểm tra**

```bash
git add .github/workflows/journal-sync.yml && git commit -m "ci: sync public journal data from ai-troy"
git push
gh run watch -R tuannvdata/ai-troy $(gh run list -R tuannvdata/ai-troy -w journal-sync -L 1 --json databaseId -q '.[0].databaseId')
```
Expected: run xanh. Repo `troy-journal` có commit mới `chore(data): sync from ai-troy`, sau đó Vercel tự deploy lại và trang hiển thị số liệu thật.
