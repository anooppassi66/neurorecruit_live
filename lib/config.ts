export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "https://backend.neurocruit.ai"
// Technology Community service (community-service/, PostgreSQL). Defaults to API_BASE, for a proxy that sends
// /api/community and /uploads/community there.
export const COMMUNITY_API_BASE = process.env.NEXT_PUBLIC_COMMUNITY_API_URL ?? API_BASE
