"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Globe, MapPin } from "lucide-react"
import Header from "@/components/header"
import { Button } from "@/components/ui/button"
import { AuthorAvatar } from "@/components/community/post-card"
import { PostFeed } from "@/components/community/post-feed"
import { communityFetch, useSession, type PublicProfile } from "@/lib/community"

// Public profile of a technology community user, with follow / unfollow and their posts
export default function AuthorPage() {
  const { id } = useParams<{ id: string }>()
  const session = useSession()
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!session) return
    communityFetch<{ profile: PublicProfile }>(`/profiles/${id}`, session.token, {}, { showError: false })
      .then((data) => setProfile(data.profile))
      .catch(() => setMissing(true))
  }, [id, session])

  const toggleFollow = async () => {
    if (!session || !profile) return
    setBusy(true)
    try {
      const data = await communityFetch<{ isFollowing: boolean; followers: number }>(
        `/profiles/${profile.id}/follow`, session.token, { method: profile.isFollowing ? "DELETE" : "POST" }
      )
      setProfile({ ...profile, ...data })
    } catch { /* toast shown */ } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <Link href="/technical-posts" className="text-sm font-medium text-[#165dd3] hover:underline">← Technology Community</Link>

        {missing && <p className="rounded-2xl bg-white p-6 text-center text-slate-500">This profile could not be found.</p>}

        {profile && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start gap-4">
              <AuthorAvatar name={profile.name} avatar={profile.avatar} className="h-20 w-20 text-xl" />
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold text-slate-900">{profile.name}</h1>
                {profile.headline && <p className="text-slate-600">{profile.headline}</p>}
                {profile.location && (
                  <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-4 w-4" />{profile.location}</p>
                )}
              </div>
              {profile.isMe ? (
                <Button asChild variant="outline">
                  <Link href={session?.user?.role === "community" ? "/community-profile" : "/my-profile#community-profile"}>Edit profile</Link>
                </Button>
              ) : (
                <Button onClick={toggleFollow} disabled={busy} variant={profile.isFollowing ? "outline" : "default"}
                  className={profile.isFollowing ? "" : "bg-[#155DFC] hover:bg-[#1150E0]"}>
                  {profile.isFollowing ? "Following" : "Follow"}
                </Button>
              )}
            </div>

            <div className="flex gap-6 text-sm">
              <span><strong className="text-slate-900">{profile.followers}</strong> <span className="text-slate-500">{profile.followers === 1 ? "follower" : "followers"}</span></span>
              <span><strong className="text-slate-900">{profile.following}</strong> <span className="text-slate-500">following</span></span>
              <span><strong className="text-slate-900">{profile.posts}</strong> <span className="text-slate-500">{profile.posts === 1 ? "post" : "posts"}</span></span>
            </div>

            {profile.bio && <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{profile.bio}</p>}

            {profile.expertise.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {profile.expertise.map((skill) => (
                  <span key={skill} className="rounded-full bg-[#165DD3]/10 px-3 py-1 text-xs font-medium text-[#165DD3]">{skill}</span>
                ))}
              </div>
            )}

            {profile.website && (
              <a href={profile.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-[#165DD3] hover:underline">
                <Globe className="h-4 w-4" /> Website
              </a>
            )}
          </section>
        )}

        {profile && session && (
          <>
            <h2 className="text-lg font-semibold text-slate-900">Posts</h2>
            <PostFeed token={session.token} author={profile.id} />
          </>
        )}
      </main>
    </div>
  )
}
