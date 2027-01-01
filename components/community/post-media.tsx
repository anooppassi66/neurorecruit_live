"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, FileText, X } from "lucide-react"
import type { PDFDocumentProxy } from "pdfjs-dist"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { formatSize, mediaUrl, type Attachment } from "@/lib/community"

// A post's attachments, laid out like LinkedIn: edge to edge across the post, never taller than 4:5.
// The wrapper is a size container, so 125cqw = 1.25 × the post's width.
export function PostMedia({ items }: { items: Attachment[] }) {
  const images = items.filter((a) => a.kind === "image")
  return (
    <div className="@container -mx-4 space-y-1">
      {images.length > 0 && <Images items={images} />}
      {items.filter((a) => a.kind !== "image").map((a) => a.kind === "video" ? (
        <video key={a.url} src={mediaUrl(a.url)} controls preload="metadata" playsInline
          className="block h-auto max-h-[125cqw] w-full bg-black" />
      ) : (
        <PdfDocument key={a.url} file={a} />
      ))}
    </div>
  )
}

// One image is shown whole. 2 sit side by side; 3 or 4 are one wide image over a row of tiles (cropped to fit).
// Clicking any image opens the full, uncropped image.
function Images({ items }: { items: Attachment[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const n = items.length
  const tile = (i: number) =>
    n === 2 ? "aspect-square" : i === 0 ? `aspect-[16/9] ${n === 3 ? "col-span-2" : "col-span-3"}` : n === 3 ? "aspect-[4/3]" : "aspect-square"

  return (
    <>
      {n === 1 ? (
        <button type="button" onClick={() => setOpen(0)} aria-label={`Open image: ${items[0].name}`} className="block w-full bg-slate-100">
          <img src={mediaUrl(items[0].url)} alt={items[0].name} loading="lazy" className="block h-auto max-h-[125cqw] w-full object-contain" />
        </button>
      ) : (
        <div className={`grid gap-0.5 ${n === 4 ? "grid-cols-3" : "grid-cols-2"}`}>
          {items.map((a, i) => (
            <button key={a.url} type="button" onClick={() => setOpen(i)} aria-label={`Open image ${i + 1} of ${n}: ${a.name}`}
              className={`block overflow-hidden bg-slate-100 ${tile(i)}`}>
              <img src={mediaUrl(a.url)} alt={a.name} loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <ImageViewer items={items} index={open} onIndex={setOpen} />
    </>
  )
}

function ImageViewer({ items, index, onIndex }: { items: Attachment[]; index: number | null; onIndex: (i: number | null) => void }) {
  const n = items.length
  const item = index === null ? null : items[index]
  const go = (step: number) => index !== null && onIndex((index + step + n) % n)
  const arrow = "absolute top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/25"

  return (
    <Dialog open={item !== null} onOpenChange={(isOpen) => !isOpen && onIndex(null)}>
      <DialogContent showCloseButton={false}
        onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1) }}
        className="flex h-[100dvh] w-screen max-w-none items-center justify-center rounded-none border-0 bg-black/95 p-0 sm:max-w-none">
        {item && (
          <>
            <DialogTitle className="sr-only">{item.name}</DialogTitle>
            <img src={mediaUrl(item.url)} alt={item.name}
              className="max-h-[calc(100dvh-6rem)] max-w-[calc(100vw-1rem)] object-contain sm:max-w-[calc(100vw-9rem)]" />
            <DialogClose aria-label="Close" className="absolute right-3 top-3 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/25">
              <X className="h-5 w-5" />
            </DialogClose>
            {n > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} aria-label="Previous image" className={`${arrow} left-3`}>
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button type="button" onClick={() => go(1)} aria-label="Next image" className={`${arrow} right-3`}>
                  <ChevronRight className="h-6 w-6" />
                </button>
                <span className="absolute bottom-5 left-1/2 -translate-x-1/2 text-sm text-white/80">{index! + 1} / {n}</span>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// pdf.js is large, so it loads only when the first PDF comes into view
let pdfjs: Promise<typeof import("pdfjs-dist")> | null = null
const loadPdfjs = () => (pdfjs ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((lib) => {
  lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString()
  return lib as typeof import("pdfjs-dist")
}))

// A PDF shown page by page like a LinkedIn document post. Falls back to a plain file card if it can't be read.
function PdfDocument({ file }: { file: Attachment }) {
  const url = mediaUrl(file.url)!
  const slide = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [ratio, setRatio] = useState(0.8) // width / height of page 1
  const [page, setPage] = useState(1)
  const [failed, setFailed] = useState(false)

  // Load the PDF when it comes near the screen
  useEffect(() => {
    let cancelled = false
    let task: { promise: Promise<PDFDocumentProxy>; destroy: () => Promise<void> } | null = null
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      try {
        const lib = await loadPdfjs()
        if (cancelled) return
        task = lib.getDocument({ url })
        const pdf = await task.promise
        const first = (await pdf.getPage(1)).getViewport({ scale: 1 })
        if (cancelled) return
        setRatio(first.width / first.height)
        setDoc(pdf)
      } catch {
        if (!cancelled) setFailed(true)
      }
    }, { rootMargin: "400px" })
    if (slide.current) observer.observe(slide.current)
    return () => {
      cancelled = true
      observer.disconnect()
      task?.destroy()
    }
  }, [url])

  // Draw the current page as large as fits the slide, sharp on high-density screens
  useEffect(() => {
    if (!doc) return
    let cancelled = false
    let render: { promise: Promise<void>; cancel: () => void } | null = null
    doc.getPage(page).then((p) => {
      const box = slide.current, c = canvas.current
      if (cancelled || !box || !c) return
      const base = p.getViewport({ scale: 1 })
      const width = Math.min(box.clientWidth, box.clientHeight * (base.width / base.height))
      const viewport = p.getViewport({ scale: (width / base.width) * (window.devicePixelRatio || 1) })
      c.width = viewport.width
      c.height = viewport.height
      c.style.width = `${width}px`
      render = p.render({ canvas: c, viewport })
      return render.promise
    }).catch(() => { /* a newer page replaced this one */ })
    return () => {
      cancelled = true
      render?.cancel()
    }
  }, [doc, page])

  if (failed) {
    return (
      <div className="px-4">
        <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-3 hover:bg-slate-50">
          <FileText className="h-8 w-8 flex-none text-red-500" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-slate-900">{file.name}</span>
            <span className="text-xs text-slate-500">PDF · {formatSize(file.size)}</span>
          </span>
          <span className="text-sm font-semibold text-[#165DD3]">Open</span>
        </a>
      </div>
    )
  }

  const pages = doc?.numPages || 0
  const arrow = "absolute top-1/2 -translate-y-1/2 rounded-full bg-white p-2 text-slate-700 shadow-md hover:bg-slate-50"
  return (
    <figure aria-label={`Document: ${file.name}`} className="bg-slate-100">
      <figcaption className="flex items-center gap-2 bg-slate-800 px-4 py-2 text-sm text-white">
        <FileText className="h-4 w-4 flex-none" />
        <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
        {pages > 0 && <span className="flex-none text-white/70">{pages} {pages === 1 ? "page" : "pages"}</span>}
        <a href={url} target="_blank" rel="noreferrer" className="flex-none font-semibold text-white hover:underline">Open</a>
      </figcaption>

      <div ref={slide} className="relative flex max-h-[125cqw] w-full items-center justify-center" style={{ aspectRatio: Math.max(ratio, 0.8) }}>
        <canvas ref={canvas} className={`h-auto max-w-full bg-white shadow-sm ${doc ? "" : "hidden"}`} />
        {!doc && <span className="text-sm text-slate-500">Loading document…</span>}
        {page > 1 && (
          <button type="button" onClick={() => setPage(page - 1)} aria-label="Previous page" className={`${arrow} left-3`}>
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        {page < pages && (
          <button type="button" onClick={() => setPage(page + 1)} aria-label="Next page" className={`${arrow} right-3`}>
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {pages > 1 && (
        <div className="flex items-center gap-3 px-4 py-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-300">
            <div className="h-full bg-[#165DD3] transition-all" style={{ width: `${(page / pages) * 100}%` }} />
          </div>
          <span className="text-xs tabular-nums text-slate-600">{page} / {pages}</span>
        </div>
      )}
    </figure>
  )
}
