import { supabase, SCREENSHOT_BUCKET } from './supabase'
import type { Screenshot, ShotKind } from './types'

function ext(file: Blob) {
  return (file.type || 'image/png').split('/')[1]?.replace('jpeg', 'jpg') ?? 'png'
}

export async function uploadScreenshot(userId: string, tradeId: string, file: File | Blob, kind: ShotKind = 'other', timeframe: string | null = null): Promise<void> {
  const path = `${userId}/${tradeId}/${crypto.randomUUID()}.${ext(file)}`
  const up = await supabase.storage.from(SCREENSHOT_BUCKET).upload(path, file, { contentType: file.type || 'image/png' })
  if (up.error) throw up.error
  const ins = await supabase.from('trade_screenshots').insert({ trade_id: tradeId, path, kind, timeframe })
  if (ins.error) throw ins.error
}

export async function uploadSetupImage(userId: string, file: File): Promise<string> {
  const path = `${userId}/setups/${crypto.randomUUID()}.${ext(file)}`
  const up = await supabase.storage.from(SCREENSHOT_BUCKET).upload(path, file, { contentType: file.type || 'image/png' })
  if (up.error) throw up.error
  return path
}

// Signed links last an hour; keep them for 50 minutes so pages don't re-request the same image.
const cache = new Map<string, { url: string; at: number }>()
export async function signUrls(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const need: string[] = []
  for (const p of new Set(paths)) {
    const c = cache.get(p)
    if (c && Date.now() - c.at < 50 * 60 * 1000) out.set(p, c.url)
    else need.push(p)
  }
  for (let i = 0; i < need.length; i += 100) {
    const chunk = need.slice(i, i + 100)
    const { data, error } = await supabase.storage.from(SCREENSHOT_BUCKET).createSignedUrls(chunk, 3600)
    if (error) throw error
    data.forEach((d, j) => { if (d.signedUrl) { out.set(chunk[j], d.signedUrl); cache.set(chunk[j], { url: d.signedUrl, at: Date.now() }) } })
  }
  return out
}

export async function listScreenshots(tradeId: string): Promise<(Screenshot & { url: string })[]> {
  const { data, error } = await supabase.from('trade_screenshots').select('*').eq('trade_id', tradeId).order('created_at')
  if (error) throw error
  if (!data.length) return []
  const urls = await signUrls(data.map((s) => s.path))
  return (data as Screenshot[]).map((s) => ({ ...s, url: urls.get(s.path) ?? '' }))
}

/** Every screenshot row of the user (no images), for galleries. */
export async function listAllScreenshotRows(): Promise<Screenshot[]> {
  const out: Screenshot[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('trade_screenshots').select('*').order('created_at').range(from, from + 999)
    if (error) throw error
    out.push(...(data as Screenshot[]))
    if (data.length < 1000) break
  }
  return out
}

export async function deleteScreenshot(s: Pick<Screenshot, 'id' | 'path'>): Promise<void> {
  await supabase.storage.from(SCREENSHOT_BUCKET).remove([s.path])
  const { error } = await supabase.from('trade_screenshots').delete().eq('id', s.id)
  if (error) throw error
}

export async function deleteTradeFiles(tradeId: string): Promise<void> {
  const { data } = await supabase.from('trade_screenshots').select('path').eq('trade_id', tradeId)
  if (data?.length) await supabase.storage.from(SCREENSHOT_BUCKET).remove(data.map((d) => d.path))
}

export const SHOT_SLOTS: { kind: ShotKind; label: string; hint: string; tfs: string[] }[] = [
  { kind: 'htf', label: 'HTF', hint: 'Higher timeframe — the big picture', tfs: ['MN', 'W1', 'D1', 'H4'] },
  { kind: 'mtf', label: 'MTF', hint: 'Middle timeframe — structure & zone', tfs: ['H4', 'H1', 'M30', 'M15'] },
  { kind: 'ltf', label: 'LTF', hint: 'Lower timeframe — your entry', tfs: ['M15', 'M5', 'M3', 'M1'] },
  { kind: 'result', label: 'Result', hint: 'P&L / broker screenshot', tfs: [] },
]
