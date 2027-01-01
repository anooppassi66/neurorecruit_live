"use client"

import { useEffect, useState } from "react"
import { Send, Trash2 } from "lucide-react"
import { communityFetch, initials, timeAgo, type Comment } from "@/lib/community"

function CommentForm({ placeholder, autoFocus, onSubmit }: {
  placeholder: string
  autoFocus?: boolean
  onSubmit: (text: string) => Promise<void>
}) {
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setSending(true)
    try {
      await onSubmit(text)
      setText("")
    } catch { /* toast shown */ } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={2000}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 text-sm outline-none focus:border-[#165DD3]"
      />
      <button type="submit" disabled={sending || !text.trim()} aria-label="Send"
        className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#155DFC] text-white disabled:opacity-40">
        <Send className="h-4 w-4" />
      </button>
    </form>
  )
}

function CommentItem({ comment, onReply, onDelete }: { comment: Comment; onReply: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-2.5">
      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600">
        {initials(comment.author.name)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl bg-slate-100 px-3.5 py-2">
          <p className="text-[13px] font-semibold text-slate-900">{comment.author.name}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{comment.text}</p>
        </div>
        <div className="mt-1 flex items-center gap-3 pl-2 text-xs text-slate-500">
          <span>{timeAgo(comment.createdAt)}</span>
          <button type="button" onClick={onReply} className="font-semibold hover:text-[#165DD3]">Reply</button>
          {comment.isMine && (
            <button type="button" onClick={onDelete} className="inline-flex items-center gap-1 hover:text-red-600">
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// Comments and one level of replies for a post. onCountChange reports how many were added (+) or removed (−).
export function Comments({ postId, token, onCountChange }: { postId: string; token: string; onCountChange: (delta: number) => void }) {
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [replyTo, setReplyTo] = useState<string | null>(null)

  useEffect(() => {
    communityFetch<{ comments: Comment[] }>(`/posts/${postId}/comments`, token)
      .then((data) => setComments(data.comments))
      .catch(() => setComments([]))
  }, [postId, token])

  const add = async (text: string, parentId?: string) => {
    const data = await communityFetch<{ comment: Comment }>(`/posts/${postId}/comments`, token, {
      method: "POST",
      body: JSON.stringify({ text, parentId }),
    })
    setComments((list) => [...(list || []), data.comment])
    onCountChange(1)
    setReplyTo(null)
  }

  const remove = async (comment: Comment) => {
    if (!confirm(comment.parent ? "Delete this reply?" : "Delete this comment and its replies?")) return
    try {
      const data = await communityFetch<{ deleted: number }>(`/comments/${comment.id}`, token, { method: "DELETE" })
      setComments((list) => (list || []).filter((c) => c.id !== comment.id && c.parent !== comment.id))
      onCountChange(-data.deleted)
    } catch { /* toast shown */ }
  }

  if (!comments) return <p className="text-sm text-slate-500">Loading comments…</p>

  return (
    <div className="space-y-4">
      <CommentForm placeholder="Write a comment…" onSubmit={(text) => add(text)} />
      {comments.filter((c) => !c.parent).map((c) => (
        <div key={c.id} className="space-y-3">
          <CommentItem comment={c} onReply={() => setReplyTo(c.id)} onDelete={() => remove(c)} />
          <div className="ml-10 space-y-3">
            {comments.filter((r) => r.parent === c.id).map((r) => (
              <CommentItem key={r.id} comment={r} onReply={() => setReplyTo(c.id)} onDelete={() => remove(r)} />
            ))}
            {replyTo === c.id && (
              <CommentForm placeholder={`Reply to ${c.author.name}…`} autoFocus onSubmit={(text) => add(text, c.id)} />
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
