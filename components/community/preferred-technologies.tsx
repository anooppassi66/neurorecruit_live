"use client"

import { useEffect, useState } from "react"
import { Check } from "lucide-react"
import { CATEGORIES, communityFetch } from "@/lib/community"

// The technologies a user wants to see first in Technology Community. Each click saves straight away.
export function PreferredTechnologies({ token }: { token: string }) {
  const [selected, setSelected] = useState<string[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    communityFetch<{ categories: string[] }>("/preferences", token)
      .then((data) => setSelected(data.categories))
      .catch(() => { /* toast shown */ })
  }, [token])

  const toggle = async (category: string) => {
    if (!selected) return
    const next = selected.includes(category) ? selected.filter((c) => c !== category) : [...selected, category]
    setSaving(true)
    setSaved(false)
    try {
      await communityFetch("/preferences", token, { method: "PUT", body: JSON.stringify({ categories: next }) })
      setSelected(next)
      setSaved(true)
    } catch { /* toast shown */ } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Preferred technologies" className="flex flex-wrap gap-2">
        {CATEGORIES.map((category) => {
          const on = !!selected?.includes(category)
          return (
            <button key={category} type="button" aria-pressed={on} disabled={!selected || saving} onClick={() => toggle(category)}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm transition disabled:cursor-default ${
                on ? "border-[#165DD3] bg-[#165DD3]/10 font-medium text-[#165DD3]" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
              }`}>
              {on && <Check className="h-3.5 w-3.5" />}
              {category}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-slate-500" aria-live="polite">
        Posts in these technologies are shown first in Technology Community.{" "}
        {saved && <span className="font-medium text-emerald-600">Saved</span>}
      </p>
    </div>
  )
}
