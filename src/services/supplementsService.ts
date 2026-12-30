// Supplements Upgrade (§6) — evidence-tiered cards from local supplements.json,
// live branded supplement search via Open Food Facts, and optional “أبحاث
// PubMed” expandable fetcher (PubMed E-utilities, keyless) with IndexedDB cache.
import { assetCache } from '../db/assetCache';
import supplementsJson from '../data/supplements.json';
import { searchFoods } from './foodSearch';

export interface Supplement {
  id: string;
  name: { ar: string; en: string };
  evidence: 'HIGH' | 'MODERATE' | 'LOW';
  summary: { ar: string; en: string };
  costTier: number;
}

export interface Study { id: string; title: string; journal?: string; date?: string; }

export const localSupplements: Supplement[] = supplementsJson as Supplement[];

const BRANDED_QUERIES = ['whey protein', 'creatine', 'protein powder', 'vitamin d', 'omega 3', 'bcaa', 'multivitamin'];

export async function brandedSupplements(query?: string): Promise<import('./foodSearch').SearchFood[]> {
  const q = query ?? BRANDED_QUERIES[Math.floor(Math.random() * BRANDED_QUERIES.length)];
  return searchFoods({ query: q, pageSize: 12 });
}

export async function pubMedSearch(term: string): Promise<Study[]> {
  const cacheId = `pubmed:${term.toLowerCase()}`;
  try {
    const cached = await assetCache.studies.get(cacheId);
    if (cached) return cached.payload as Study[];
  } catch { /* ignore */ }

  try {
    const esRes = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&term=${encodeURIComponent(term)}&retmax=3`);
    const es = await esRes.json();
    const ids: string[] = es.esearchresult?.idlist ?? [];
    if (!ids.length) return [];
    const suRes = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}`);
    const su = await suRes.json();
    const studies: Study[] = ids.map((id) => {
      const r = su.result[id];
      return { id, title: r.title ?? '', journal: r.fulljournalname, date: r.pubdate };
    });
    await assetCache.studies.put({ id: cacheId, payload: studies, updatedAt: Date.now() });
    return studies;
  } catch {
    return [];
  }
}