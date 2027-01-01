"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import Header from "@/components/header"
import { PostFeed } from "@/components/community/post-feed"
import { communityFetch, useSession } from "@/lib/community"

export default function TechnicalPostsPage() {
  const session = useSession()
  const [preferred, setPreferred] = useState<number | null>(null)

  useEffect(() => {
    if (!session) return
    communityFetch<{ categories: string[] }>("/preferences", session.token, {}, { showError: false })
      .then((data) => setPreferred(data.categories.length))
      .catch(() => { /* the feed still works without it */ })
  }, [session])

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <div>
          <h1 className="text-2xl font-bold text-[#165dd3]">Technology Community</h1>
          <p className="text-sm text-slate-500">Ideas, research and demos from the Neurocruit technology community.</p>
          {session && preferred !== null && (
            <p className="mt-2 text-sm text-slate-600">
              {preferred ? "Posts in your preferred technologies are shown first. " : "Choose your preferred technologies to see matching posts first. "}
              <Link href={session.user?.role === "community" ? "/community-profile" : "/my-profile#technologies"}
                className="font-medium text-[#165dd3] hover:underline">
                {preferred ? "Change" : "Choose technologies"}
              </Link>
            </p>
          )}
        </div>
        {session && <PostFeed token={session.token} showComposer />}
      </main>
    </div>
  )
}
