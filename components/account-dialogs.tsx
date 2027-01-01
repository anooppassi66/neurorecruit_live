"use client"

// "Update Password" and "Delete Account", opened from the user menu in the header
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiFetch } from "@/lib/api"
import { API_BASE } from "@/lib/config"

type Props = { open: boolean; onOpenChange: (open: boolean) => void; token: string }

// Errors show in the dialog; the success message shows as a toast
const authRequest = (path: string, token: string, method: string, body: object) =>
  apiFetch(`${API_BASE}/api/auth/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }, { showError: false })

function PasswordInput({ id, label, value, onChange, autoComplete }: {
  id: string; label: string; value: string; onChange: (value: string) => void; autoComplete: string
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="password" required minLength={autoComplete === "new-password" ? 6 : undefined}
        autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

const EMPTY = { current: "", next: "", confirm: "" }

export function UpdatePasswordDialog({ open, onOpenChange, token }: Props) {
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  const setOpen = (value: boolean) => {
    if (!value) {
      setForm(EMPTY)
      setError("")
    }
    onOpenChange(value)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.next !== form.confirm) {
      setError("The new passwords do not match.")
      return
    }
    setSaving(true)
    setError("")
    try {
      await authRequest("password", token, "PUT", { currentPassword: form.current, newPassword: form.next })
      setOpen(false)
    } catch (err: any) {
      setError(err?.message || "Could not update your password")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Update password</DialogTitle>
            <DialogDescription>Enter your current password, then choose a new one of at least 6 characters.</DialogDescription>
          </DialogHeader>
          <PasswordInput id="current-password" label="Current password" autoComplete="current-password"
            value={form.current} onChange={(current) => setForm({ ...form, current })} />
          <PasswordInput id="new-password" label="New password" autoComplete="new-password"
            value={form.next} onChange={(next) => setForm({ ...form, next })} />
          <PasswordInput id="confirm-password" label="Confirm new password" autoComplete="new-password"
            value={form.confirm} onChange={(confirm) => setForm({ ...form, confirm })} />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-[#155DFC] hover:bg-[#1150E0]">
              {saving ? "Updating…" : "Update password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function DeleteAccountDialog({ open, onOpenChange, token, onDeleted }: Props & { onDeleted: () => void }) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [deleting, setDeleting] = useState(false)

  const setOpen = (value: boolean) => {
    if (!value) {
      setPassword("")
      setError("")
    }
    onOpenChange(value)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setDeleting(true)
    setError("")
    try {
      await authRequest("me", token, "DELETE", { password })
      onDeleted()
    } catch (err: any) {
      setError(err?.message || "Could not delete your account")
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Delete account</DialogTitle>
            <DialogDescription>
              This permanently deletes your account, your profile and uploaded resume, and everything you have shared in
              Technology Community: posts, comments, likes and follows. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <PasswordInput id="delete-password" label="Enter your password to confirm" autoComplete="current-password"
            value={password} onChange={setPassword} />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={deleting}>
              {deleting ? "Deleting…" : "Delete account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
