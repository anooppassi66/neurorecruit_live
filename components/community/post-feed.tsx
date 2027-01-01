"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { PostCard } from "@/components/community/post-card"
import { PostComposer } from "@/components/community/post-composer"
import { communityFetch, type Post } from "@/lib/community"

// 10 posts at a time: posts in the user's preferred technologies first, then the rest, each newest first.
// `author` limits the list to one community profile (newest first).
export function PostFeed({ token, author, showComposer }: { token: string; author?: string; showComposer?: boolean }) {
  const [posts, setPosts] = useState<Post[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (cursor?: string) => {
    setLoading(true)
    try {
      const query = new URLSearchParams()
      if (author) query.set("author", author)
      if (cursor) query.set("cursor", cursor)
      const data = await communityFetch<{ posts: Post[]; nextCursor: string | null }>(`/posts?${query}`, token)
      setPosts((list) => (cursor ? [...list, ...data.posts] : data.posts))
      setNextCursor(data.nextCursor)
    } catch { /* toast shown */ } finally {
      setLoading(false)
    }
  }, [token, author])

  useEffect(() => { load() }, [load])

  return (
    <div className="space-y-4">
      {showComposer && <PostComposer token={token} onPosted={(post) => setPosts((list) => [post, ...list])} />}

      {posts.map((post) => (
        <PostCard key={post.id} post={post} token={token} onDeleted={() => setPosts((list) => list.filter((p) => p.id !== post.id))} />
      ))}

      {loading && <p className="py-6 text-center text-sm text-slate-500">Loading posts…</p>}
      {!loading && posts.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white py-10 text-center text-sm text-slate-500">
          No technical posts yet.
        </p>
      )}
      {!loading && nextCursor && (
        <div className="text-center">
          <Button variant="outline" onClick={() => load(nextCursor)}>Load more</Button>
        </div>
      )}
    </div>
  )
}
