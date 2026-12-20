/*
 * Web Worker помощника Bookify: запускает Llama прямо в браузере через Transformers.js (WebGPU).
 * Работает в отдельном потоке, чтобы страница не тормозила, пока модель думает.
 *
 * Сообщения:
 *   → { type: 'load', model }                  ← { type: 'progress', progress, loaded, total } … { type: 'ready' }
 *   → { type: 'generate', id, messages }       ← { type: 'token', id, text } … { type: 'done', id, text }
 *   ← { type: 'error', id?, message }
 */
import { pipeline, TextStreamer } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3'

let generator = null
let loading = null
const files = new Map()

async function load(model) {
  if (generator) return generator
  if (!loading) {
    loading = pipeline('text-generation', model, {
      dtype: 'q4f16',
      device: 'webgpu',
      progress_callback: p => {
        // Модель — несколько файлов; считаем общий прогресс по байтам
        if (p.status === 'progress' && p.file) {
          files.set(p.file, { loaded: p.loaded || 0, total: p.total || 0 })
          let loaded = 0, total = 0
          for (const f of files.values()) { loaded += f.loaded; total += f.total }
          self.postMessage({ type: 'progress', progress: total ? loaded / total : 0, loaded, total })
        }
      }
    }).then(g => { generator = g; return g })
      .catch(e => { loading = null; throw e })
  }
  return loading
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      await load(data.model)
      self.postMessage({ type: 'ready' })
      return
    }
    if (data.type === 'generate') {
      const g = await load(data.model)
      let text = ''
      const streamer = new TextStreamer(g.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: chunk => {
          text += chunk
          self.postMessage({ type: 'token', id: data.id, text })
        }
      })
      const out = await g(data.messages, { max_new_tokens: 180, do_sample: false, repetition_penalty: 1.1, streamer })
      const last = out?.[0]?.generated_text
      const final = Array.isArray(last) ? (last.at(-1)?.content || text) : text
      self.postMessage({ type: 'done', id: data.id, text: final.trim() })
    }
  } catch (e) {
    self.postMessage({ type: 'error', id: data.id, message: String(e?.message || e) })
  }
}
