const API = 'http://localhost:8000'

export interface SearchResult {
  chunk_id: number
  document_id: number
  filename: string
  filetype: string
  tags: string[]
  chunk_index: number
  snippet: string
  full_text: string
  score: number
}

export async function uploadFile(file: File, tags: string) {
  const form = new FormData()
  form.append('file', file)

  const url = `${API}/upload${tags ? `?tags=${encodeURIComponent(tags)}` : ''}`
  const res = await fetch(url, { method: 'POST', body: form })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.detail || 'upload failed')
  }
  return res.json()
}

export async function search(query: string, filetype?: string, tag?: string, mode: string = 'semantic') {
  const params = new URLSearchParams({ q: query, mode })
  if (filetype) params.set('filetype', filetype)
  if (tag) params.set('tag', tag)

  const res = await fetch(`${API}/search?${params}`)
  const data = await res.json()
  return data.results as SearchResult[]
}
