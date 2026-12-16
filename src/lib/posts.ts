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
