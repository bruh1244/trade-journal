import { supabase, SCREENSHOT_BUCKET } from './supabase'
import type { Screenshot } from './types'

export async function uploadScreenshot(userId: string, tradeId: string, file: File | Blob): Promise<void> {
  const type = file.type || 'image/png'
  const ext = type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'png'
  const path = `${userId}/${tradeId}/${crypto.randomUUID()}.${ext}`
  const up = await supabase.storage.from(SCREENSHOT_BUCKET).upload(path, file, { contentType: type })
  if (up.error) throw up.error
  const ins = await supabase.from('trade_screenshots').insert({ trade_id: tradeId, path })
  if (ins.error) throw ins.error
}

export async function listScreenshots(tradeId: string): Promise<(Screenshot & { url: string })[]> {
  const { data, error } = await supabase.from('trade_screenshots').select('*').eq('trade_id', tradeId).order('created_at')
  if (error) throw error
  if (!data.length) return []
  const signed = await supabase.storage.from(SCREENSHOT_BUCKET).createSignedUrls(data.map((s) => s.path), 3600)
  if (signed.error) throw signed.error
  return data.map((s, i) => ({ ...(s as Screenshot), url: signed.data[i]?.signedUrl ?? '' }))
}

export async function deleteScreenshot(s: Screenshot): Promise<void> {
  await supabase.storage.from(SCREENSHOT_BUCKET).remove([s.path])
  const { error } = await supabase.from('trade_screenshots').delete().eq('id', s.id)
  if (error) throw error
}

export async function deleteTradeFiles(tradeId: string): Promise<void> {
  const { data } = await supabase.from('trade_screenshots').select('path').eq('trade_id', tradeId)
  if (data?.length) await supabase.storage.from(SCREENSHOT_BUCKET).remove(data.map((d) => d.path))
}
