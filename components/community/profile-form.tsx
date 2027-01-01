"use client"

// The community profile editor (on /community-profile for community members, and in a dialog on My Profile for job seekers)
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useDispatch } from "react-redux"
import { Camera, Edit3 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { AuthorAvatar } from "@/components/community/post-card"
import { setCredentials } from "@/store/authSlice"
import { FILE_RULES, communityFetch, mediaUrl, useSession, type CommunityProfile } from "@/lib/community"

const FIELDS = [
  ["name", "Full name", "Jane Cooper"],
  ["headline", "Headline", "e.g. Neuroscientist · BCI researcher"],
  ["location", "Location", "City, Country"],
  ["expertise", "Expertise (comma-separated)", "EEG, PyTorch, Signal processing"],
  ["website", "Website", "yourwebsite.com"],
] as const

type Form = Record<(typeof FIELDS)[number][0] | "bio", string>
type Session = { token: string; user: any }

const toForm = (p: CommunityProfile): Form => ({
  name: p.name || "", headline: p.headline || "", location: p.location || "", bio: p.bio || "",
  expertise: (p.expertise || []).join(", "), website: p.website || "",
})

// Saving also makes the name the user's account name
export function CommunityProfileForm({ session, profile, onSaved, className = "" }: {
  session: Session; profile: CommunityProfile; onSaved: (profile: CommunityProfile) => void; className?: string
}) {
  const dispatch = useDispatch()
  const [form, setForm] = useState<Form>(() => toForm(profile))
  const [avatar, setAvatar] = useState<{ current?: string; file?: File; preview?: string }>({ current: profile.avatar })
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)

  const pickPhoto = (file?: File) => {
    if (!file) return
    if (FILE_RULES[file.type]?.kind !== "image" || file.size > FILE_RULES[file.type].max) {
      setError("Profile photo must be a JPG, PNG, GIF or WebP image up to 10 MB.")
      return
    }
    setError("")
    setAvatar({ ...avatar, file, preview: URL.createObjectURL(file) })
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError("")
    try {
      const body = new FormData()
      Object.entries(form).forEach(([k, v]) => body.append(k, v))
      if (avatar.file) body.append("avatar", avatar.file)
      const data = await communityFetch<{ profile: CommunityProfile; user: any }>(
        "/profiles/me", session.token, { method: "PUT", body }, { showSuccess: true, showError: false }
      )
      setAvatar({ current: data.profile.avatar })
      setForm({ ...form, website: data.profile.website || "" })
      // Keep the name in the header in step
      const user = data.user || { ...session.user, name: data.profile.name }
      dispatch(setCredentials({ token: session.token, user }))
      localStorage.setItem("user", JSON.stringify(user))
      onSaved(data.profile)
    } catch (err: any) {
      setError(err?.message || "Could not save your profile")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className={`@container space-y-5 ${className}`}>
      <div className="flex items-center gap-4">
        {avatar.preview || avatar.current ? (
          <img src={avatar.preview || mediaUrl(avatar.current)} alt="Profile photo" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <AuthorAvatar name={form.name} className="h-20 w-20 text-xl" />
        )}
        <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden
          onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = "" }} />
        <Button type="button" variant="outline" onClick={() => photoInput.current?.click()}>
          <Camera className="h-4 w-4" /> {avatar.current || avatar.preview ? "Change photo" : "Add photo"}
        </Button>
      </div>

      <div className="grid gap-4 @lg:grid-cols-2">
        {FIELDS.map(([key, label, placeholder]) => (
          <div key={key} className={`space-y-1.5 ${key === "expertise" ? "@lg:col-span-2" : ""}`}>
            <Label htmlFor={key}>{label}</Label>
            <Input id={key} value={form[key]} placeholder={placeholder} required={key === "name"}
              maxLength={key === "headline" ? 120 : 200}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          </div>
        ))}
        <div className="space-y-1.5 @lg:col-span-2">
          <Label htmlFor="bio">About you</Label>
          <Textarea id="bio" rows={5} maxLength={2000} value={form.bio}
            placeholder="Your research, projects and what you like to write about"
            onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="bg-[#155DFC] hover:bg-[#1150E0]">
          {saving ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  )
}

// My Profile card for job seekers: how they appear on their Technology Community posts, with an editor dialog
export function CommunityProfileCard() {
  const session = useSession()
  const [profile, setProfile] = useState<CommunityProfile | null>(null)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!session) return
    communityFetch<{ profile: CommunityProfile }>("/profiles/me", session.token, {}, { showError: false })
      .then((data) => setProfile(data.profile))
      .catch(() => setFailed(true))
  }, [session])

  return (
    <Card id="community-profile">
      <CardHeader className="border-b">
        <CardTitle>Community Profile</CardTitle>
        <CardDescription>How you appear on your Technology Community posts.</CardDescription>
        {profile && (
          <CardAction>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)}>
              <Edit3 className="h-4 w-4" /> Edit
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="pt-6 space-y-3 text-sm">
        {profile ? (
          <>
            <div className="flex items-center gap-3">
              <AuthorAvatar name={profile.name} avatar={profile.avatar} className="h-12 w-12" />
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">{profile.name}</p>
                <p className="truncate text-slate-500">{profile.headline || "Add a headline, photo and bio for your posts."}</p>
              </div>
            </div>
            <Link href={`/technical-posts/authors/${profile.id}`} className="inline-block font-medium text-[#165dd3] hover:underline">
              View public profile →
            </Link>
          </>
        ) : (
          failed && <p className="text-slate-500">Your community profile could not be loaded.</p>
        )}
      </CardContent>

      {profile && session && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Edit community profile</DialogTitle>
              <DialogDescription>This is what people see on your posts and your profile page.</DialogDescription>
            </DialogHeader>
            <CommunityProfileForm session={session} profile={profile} onSaved={(p) => { setProfile(p); setOpen(false) }} />
          </DialogContent>
        </Dialog>
      )}
    </Card>
  )
}
