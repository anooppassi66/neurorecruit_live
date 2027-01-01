"use client"

// Shared pieces for the Technical Posts (technology community) pages
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useSelector } from "react-redux"
import type { RootState } from "@/store"
import { apiFetch } from "@/lib/api"
import { COMMUNITY_API_BASE } from "@/lib/config"
import { isTokenValid } from "@/components/auth-shell"

export type Attachment = { url: string; kind: "image" | "video" | "pdf"; name: string; size: number }
export type Author = { id: string; name: string; headline?: string; avatar?: string }
export type Post = {
  id: string
  category: string
  text: string
  attachments: Attachment[]
  author: Author
  likes: number
  dislikes: number
  myReaction: "like" | "dislike" | null
  commentCount: number
  isMine: boolean
  createdAt: string
}
export type Comment = { id: string; text: string; parent: string | null; createdAt: string; author: { id: string; name: string }; isMine: boolean }
export type CommunityProfile = Author & {
  bio?: string; expertise: string[]; location?: string; website?: string
}
export type PublicProfile = CommunityProfile & { followers: number; following: number; posts: number; isFollowing: boolean; isMe: boolean }

// Post categories and preferred technologies; same list as CATEGORIES in community-service/routes/community.js
export const CATEGORIES = [
  "AI & Machine Learning",
  "Neurotechnology & BCI",
  "Data Science & Analytics",
  "Web Development",
  "Mobile Development",
  "Cloud & DevOps",
  "Cybersecurity",
  "Blockchain & Web3",
  "IoT & Embedded Systems",
  "Robotics",
  "UI/UX Design",
  "Other",
]

// Same rules as the server: up to 4 files; images 10 MB, PDFs 20 MB, videos 100 MB
export const MAX_FILES = 4
const MB = 1024 * 1024
export const FILE_RULES: Record<string, { kind: Attachment["kind"]; max: number }> = {
  "image/jpeg": { kind: "image", max: 10 * MB },
  "image/png": { kind: "image", max: 10 * MB },
  "image/gif": { kind: "image", max: 10 * MB },
  "image/webp": { kind: "image", max: 10 * MB },
  "video/mp4": { kind: "video", max: 100 * MB },
  "video/webm": { kind: "video", max: 100 * MB },
  "application/pdf": { kind: "pdf", max: 20 * MB },
}
export const ACCEPT = Object.keys(FILE_RULES).join(",")

export const mediaUrl = (path?: string) => (path ? `${COMMUNITY_API_BASE}${path}` : undefined)

// Calls /api/community with the user's token. Success toasts are off unless asked for.
export function communityFetch<T = any>(path: string, token: string, init: RequestInit = {}, options: Parameters<typeof apiFetch>[2] = {}) {
  const json = init.body && !(init.body instanceof FormData)
  return apiFetch<T>(`${COMMUNITY_API_BASE}/api/community${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(json ? { "Content-Type": "application/json" } : {}) },
  }, { showSuccess: false, ...options })
}

// The signed-in token and user, or null until known. Sends visitors without a valid token to /login.
export function useSession() {
  const router = useRouter()
  const tokenFromStore = useSelector((s: RootState) => s.auth.token)
  const userFromStore = useSelector((s: RootState) => s.auth.user)
  const [session, setSession] = useState<{ token: string; user: any } | null>(null)

  useEffect(() => {
    const token = tokenFromStore || localStorage.getItem("token")
    if (!token || !isTokenValid(token)) {
      router.push("/login")
      return
    }
    setSession({ token, user: userFromStore || JSON.parse(localStorage.getItem("user") || "null") })
  }, [tokenFromStore, userFromStore, router])

  return session
}

export const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?"

export function formatSize(bytes: number) {
  return bytes >= MB ? `${(bytes / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}
