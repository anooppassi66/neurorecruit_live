"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { MessageCircle, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Comments } from "@/components/community/comments"
import { PostMedia } from "@/components/community/post-media"
import { communityFetch, initials, mediaUrl, timeAgo, type Post } from "@/lib/community"

export function AuthorAvatar({ name, avatar, className = "h-10 w-10" }: { name: string; avatar?: string; className?: string }) {
  return (
    <Avatar className={className}>
      {avatar && <AvatarImage src={mediaUrl(avatar)} alt={name} className="object-cover" />}
      <AvatarFallback className="bg-[#165DD3]/10 font-semibold text-[#165DD3]">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}

// Long text is cut to 3 lines with "…more", like LinkedIn
function PostText({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [cut, setCut] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || expanded) return
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [text, expanded])

  return (
    <div className="relative">
      <p ref={ref} className={`whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800 ${expanded ? "" : "line-clamp-3"}`}>
        {text}
      </p>
      {cut && !expanded && (
        <button type="button" onClick={() => setExpanded(true)}
          className="absolute bottom-0 right-0 bg-white pl-1.5 text-[15px] leading-relaxed text-slate-500 hover:text-[#165DD3] hover:underline">
          …more
        </button>
      )}
    </div>
  )
}

export function PostCard({ post, token, onDeleted }: { post: Post; token: string; onDeleted: () => void }) {
  const [reaction, setReaction] = useState({ likes: post.likes, dislikes: post.dislikes, myReaction: post.myReaction })
  const [reacting, setReacting] = useState(false)
  const [commentCount, setCommentCount] = useState(post.commentCount)
  const [showComments, setShowComments] = useState(false)

  // Clicking your current reaction again removes it
  const react = async (value: "like" | "dislike") => {
    setReacting(true)
    try {
      const data = await communityFetch<typeof reaction>(`/posts/${post.id}/reaction`, token, {
        method: "PUT",
        body: JSON.stringify({ reaction: reaction.myReaction === value ? null : value }),
      })
      setReaction(data)
    } catch { /* toast shown */ } finally {
      setReacting(false)
    }
  }

  const remove = async () => {
    if (!confirm("Delete this post? Its files and comments will be removed too.")) return
    try {
      await communityFetch(`/posts/${post.id}`, token, { method: "DELETE" }, { showSuccess: true })
      onDeleted()
    } catch { /* toast shown */ }
  }

  const button = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition disabled:opacity-60 ${
      active ? "bg-[#165DD3]/10 text-[#165DD3]" : "text-slate-600 hover:bg-slate-100"
    }`

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <header className="flex items-start gap-3">
        <Link href={`/technical-posts/authors/${post.author.id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <AuthorAvatar name={post.author.name} avatar={post.author.avatar} />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-slate-900 hover:underline">{post.author.name}</span>
            <span className="block truncate text-xs text-slate-500">
              {post.author.headline ? `${post.author.headline} · ` : ""}{timeAgo(post.createdAt)}
            </span>
          </span>
        </Link>
        {post.isMine && (
          <button type="button" onClick={remove} aria-label="Delete post" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </header>

      {post.category && (
        <span className="inline-flex rounded-full bg-[#165DD3]/10 px-2.5 py-0.5 text-xs font-medium text-[#165DD3]">{post.category}</span>
      )}
      {post.text && <PostText text={post.text} />}
      {post.attachments.length > 0 && <PostMedia items={post.attachments} />}

      <div className="flex items-center gap-1 border-t border-slate-100 pt-2">
        <button type="button" disabled={reacting} onClick={() => react("like")} aria-pressed={reaction.myReaction === "like"}
          aria-label="Like" className={button(reaction.myReaction === "like")}>
          <ThumbsUp className="h-4 w-4" /> {reaction.likes}
        </button>
        <button type="button" disabled={reacting} onClick={() => react("dislike")} aria-pressed={reaction.myReaction === "dislike"}
          aria-label="Dislike" className={button(reaction.myReaction === "dislike")}>
          <ThumbsDown className="h-4 w-4" /> {reaction.dislikes}
        </button>
        <button type="button" onClick={() => setShowComments(!showComments)} aria-expanded={showComments} className={button(showComments)}>
          <MessageCircle className="h-4 w-4" /> {commentCount} {commentCount === 1 ? "comment" : "comments"}
        </button>
      </div>

      {showComments && <Comments postId={post.id} token={token} onCountChange={(d) => setCommentCount((n) => n + d)} />}
    </article>
  )
}
