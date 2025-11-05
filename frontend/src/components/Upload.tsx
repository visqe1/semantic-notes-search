import { useState, useRef } from 'react'
import { uploadFile } from '../api'
import './Upload.css'

export default function Upload({ onUpload }: { onUpload: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [tags, setTags] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return

    setLoading(true)
    setMsg('')

    try {
      const res = await uploadFile(file, tags)
      setMsg(`uploaded ${res.filename} (${res.num_chunks} chunks)`)
      setFile(null)
      setTags('')
      if (inputRef.current) inputRef.current.value = ''
      onUpload()
    } catch (err) {
      setMsg(`error: ${err instanceof Error ? err.message : 'failed'}`)
    }
    setLoading(false)
  }

  return (
    <div className="upload">
      <form onSubmit={submit}>
        <div
          className={`dropzone ${file ? 'has-file' : ''}`}
          onClick={() => inputRef.current?.click()}
          onDrop={e => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f && (f.name.endsWith('.pdf') || f.name.endsWith('.md'))) setFile(f)
          }}
          onDragOver={e => e.preventDefault()}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.md"
            onChange={e => setFile(e.target.files?.[0] || null)}
            hidden
          />
          {file ? (
            <span className="filename">{file.name}</span>
          ) : (
            <>
              <span className="label">drop file or click</span>
              <span className="hint">.pdf, .md</span>
            </>
          )}
        </div>

        <input
          type="text"
          value={tags}
          onChange={e => setTags(e.target.value)}
          placeholder="tags (comma separated)"
          className="tags-input"
        />

        <button type="submit" disabled={!file || loading}>
          {loading ? 'uploading...' : 'upload'}
        </button>
      </form>

      {msg && <p className={`msg ${msg.startsWith('error') ? 'error' : ''}`}>{msg}</p>}
    </div>
  )
}
