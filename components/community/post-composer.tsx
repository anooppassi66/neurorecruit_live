"use client"

import { useRef, useState } from "react"
import { FileText, ImageIcon, Paperclip, Video, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ACCEPT, CATEGORIES, FILE_RULES, MAX_FILES, communityFetch, formatSize, type Post } from "@/lib/community"

const KIND_ICON = { image: ImageIcon, video: Video, pdf: FileText }

// Lets a signed-in user (community member or job seeker) publish a post: a category, text, and up to 4 images, videos or PDFs
export function PostComposer({ token, onPosted }: { token: string; onPosted: (post: Post) => void }) {
  const [text, setText] = useState("")
  const [category, setCategory] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState("")
  const [posting, setPosting] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const addFiles = (list: FileList | null) => {
    const picked = Array.from(list || [])
    const bad = picked.find((f) => !FILE_RULES[f.type])
    const big = picked.find((f) => FILE_RULES[f.type] && f.size > FILE_RULES[f.type].max)
    const next = [...files, ...picked.filter((f) => FILE_RULES[f.type] && f.size <= FILE_RULES[f.type].max)]
    if (bad) setError(`${bad.name}: only images (JPG, PNG, GIF, WebP), videos (MP4, WebM) and PDFs can be attached.`)
    else if (big) setError(`${big.name} is too large. Images can be up to 10 MB, PDFs 20 MB and videos 100 MB.`)
    else if (next.length > MAX_FILES) setError(`You can attach up to ${MAX_FILES} files.`)
    else setError("")
    setFiles(next.slice(0, MAX_FILES))
    if (input.current) input.current.value = ""
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPosting(true)
    setError("")
    try {
      const body = new FormData()
      body.append("text", text)
      body.append("category", category)
      files.forEach((f) => body.append("files", f))
      const data = await communityFetch<{ post: Post }>("/posts", token, { method: "POST", body }, { showSuccess: true, showError: false })
      onPosted(data.post)
      setText("")
      setCategory("")
      setFiles([])
    } catch (err: any) {
      setError(err?.message || "Could not publish your post")
    } finally {
      setPosting(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={5000}
        rows={3}
        placeholder="Share an idea, research or a demo with the community…"
        aria-label="Post text"
        className="w-full resize-y rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none transition focus:border-[#165DD3] focus:shadow-[0_0_0_4px_rgba(22,93,211,0.12)]"
      />

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((f, i) => {
            const Icon = KIND_ICON[FILE_RULES[f.type].kind]
            return (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <Icon className="h-4 w-4 flex-none text-[#165DD3]" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-xs text-slate-500">{formatSize(f.size)}</span>
                <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}
                  className="rounded p-1 text-slate-500 hover:bg-slate-200">
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select value={category} onChange={(e) => setCategory(e.target.value)} required aria-label="Category"
            className={`h-8 rounded-md border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-[#165DD3] ${category ? "text-slate-800" : "text-slate-500"}`}>
            <option value="" disabled>Choose a category</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => addFiles(e.target.files)} />
          <Button type="button" variant="outline" size="sm" disabled={files.length >= MAX_FILES} onClick={() => input.current?.click()}>
            <Paperclip className="h-4 w-4" /> Add files
          </Button>
          <span className="text-xs text-slate-500">Up to {MAX_FILES} images, videos or PDFs</span>
        </div>
        <Button type="submit" disabled={posting || (!text.trim() && !files.length)} className="bg-[#155DFC] hover:bg-[#1150E0]">
          {posting ? "Posting…" : "Post"}
        </Button>
      </div>
    </form>
  )
}
