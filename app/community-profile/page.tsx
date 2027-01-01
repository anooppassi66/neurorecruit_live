"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import Header from "@/components/header"
import { CommunityProfileForm } from "@/components/community/profile-form"
import { PreferredTechnologies } from "@/components/community/preferred-technologies"
import { communityFetch, useSession, type CommunityProfile } from "@/lib/community"

// Profile management for technology community users (job seekers edit theirs on My Profile)
export default function CommunityProfilePage() {
  const router = useRouter()
  const session = useSession()
  const [profile, setProfile] = useState<CommunityProfile | null>(null)

  useEffect(() => {
    if (!session) return
    if (session.user?.role !== "community") {
      router.replace("/my-profile")
      return
    }
    communityFetch<{ profile: CommunityProfile }>("/profiles/me", session.token)
      .then((data) => setProfile(data.profile))
      .catch(() => { /* toast shown */ })
  }, [session, router])

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#165dd3]">Your community profile</h1>
            <p className="text-sm text-slate-500">This is what people see on your posts and your profile page.</p>
          </div>
          {profile && (
            <Link href={`/technical-posts/authors/${profile.id}`} className="text-sm font-medium text-[#165dd3] hover:underline">
              View public profile →
            </Link>
          )}
        </div>

        {profile && session && (
          <CommunityProfileForm session={session} profile={profile} onSaved={setProfile}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" />
        )}

        {profile && session && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Preferred technologies</h2>
            <PreferredTechnologies token={session.token} />
          </section>
        )}
      </main>
    </div>
  )
}
