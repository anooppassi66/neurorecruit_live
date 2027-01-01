"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { apiFetch } from "@/lib/api"
import { API_BASE } from "@/lib/config"
import { Pencil, Trash2, Plus, LogOut, Phone, Mail, Briefcase, X, Check, User, UserX, MapPin, DollarSign } from "lucide-react"
import RichTextEditor from "@/components/RichTextEditor"

// Recruiter accounts kept in our database (signup with an emailed code); see server/routes/recruiterAccounts.js
const API = `${API_BASE}/api/recruiter-accounts`
const TOKEN_KEY = "recruiter_account_token"
const USER_KEY = "recruiter_account_user"
const BRAND = "#165dd3"
const BRAND_BTN = "#155dfc"

type Job = {
  _id: string
  title: string
  description: string
  skills: string[]
  city: string
  hourlyRate: string
  contactEmail: string
  contactPhone: string
  recruiterName: string
  recruiterEmail: string
}
type Recruiter = { id: string | number; name: string; email: string; contactEmail?: string; contactPhone?: string }
// "verify" = enter the signup code emailed to authForm.email.
// Forgot password: "forgot" (enter email) → "forgot-code" (enter the emailed code) → "reset" (new password)
type AuthMode = "signin" | "signup" | "verify" | "forgot" | "forgot-code" | "reset"

export default function RecruiterToolPage() {
  const [recruiter, setRecruiter] = useState<Recruiter | null>(null)
  const [token, setToken] = useState<string>("")
  const [jobs, setJobs] = useState<Job[]>([])

  const [mode, setMode] = useState<AuthMode>("signin")
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "", confirmPassword: "" })
  const [otp, setOtp] = useState("")
  const [resetToken, setResetToken] = useState("")
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState("")

  const [showDelete, setShowDelete] = useState(false)
  const [deletePassword, setDeletePassword] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState("")

  const [contactForm, setContactForm] = useState({ contactEmail: "", contactPhone: "" })
  const [contactSaving, setContactSaving] = useState(false)
  const [showContact, setShowContact] = useState(false)

  const [jobForm, setJobForm] = useState({ title: "", description: "", skills: "", city: "", hourlyRate: "" })
  const [editingJob, setEditingJob] = useState<Job | null>(null)
  const [jobLoading, setJobLoading] = useState(false)
  const [showJobForm, setShowJobForm] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(TOKEN_KEY)
    const savedUser = localStorage.getItem(USER_KEY)
    if (saved && savedUser) {
      const r: Recruiter = JSON.parse(savedUser)
      setToken(saved)
      setRecruiter(r)
      setContactForm({ contactEmail: r.contactEmail || "", contactPhone: r.contactPhone || "" })
    }
  }, [])

  useEffect(() => {
    if (token) fetchJobs()
  }, [token])

  const authHeader = () => ({ Authorization: `Bearer ${token}` })

  const fetchJobs = async () => {
    try {
      const data = await apiFetch<Job[]>(`${API}/jobs`, { headers: authHeader() }, { showSuccess: false })
      setJobs(data)
    } catch (err: any) {
      // Expired or unknown session: back to sign in (the toast says why)
      if (err?.status === 401) handleLogout()
    }
  }

  const post = (path: string, body: object) => apiFetch<any>(`${API}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  }, { toastId: `recruiter:${path}` })

  const runAuth = async (action: () => Promise<void>) => {
    setAuthLoading(true)
    setAuthError("")
    try {
      await action()
    } catch (err: any) {
      setAuthError(err?.message || "Network error")
    } finally {
      setAuthLoading(false)
    }
  }

  const signIn = (data: { token: string; recruiter: Recruiter }) => {
    setToken(data.token)
    setRecruiter(data.recruiter)
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(USER_KEY, JSON.stringify(data.recruiter))
    setContactForm({ contactEmail: data.recruiter.contactEmail || "", contactPhone: data.recruiter.contactPhone || "" })
  }

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    runAuth(async () => signIn(await post("login", { email: authForm.email, password: authForm.password })))
  }

  const handleRegister = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (authForm.password !== authForm.confirmPassword) {
      setAuthError("Passwords do not match")
      return
    }
    runAuth(async () => {
      await post("register", { name: authForm.name, email: authForm.email, password: authForm.password })
      setOtp("")
      setMode("verify")
    })
  }

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault()
    runAuth(async () => signIn(await post("register/verify-otp", { email: authForm.email, otp })))
  }

  const switchMode = (next: AuthMode) => {
    setMode(next)
    setAuthError("")
  }

  const clearPasswords = () => setAuthForm(f => ({ ...f, password: "", confirmPassword: "" }))

  const handleForgot = (e?: React.FormEvent) => {
    e?.preventDefault()
    runAuth(async () => {
      await post("forgot-password", { email: authForm.email })
      setOtp("")
      setMode("forgot-code")
    })
  }

  const handleForgotVerify = (e: React.FormEvent) => {
    e.preventDefault()
    runAuth(async () => {
      const data = await post("forgot-password/verify-otp", { email: authForm.email, otp })
      setResetToken(data.resetToken)
      clearPasswords()
      setMode("reset")
    })
  }

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (authForm.password !== authForm.confirmPassword) {
      setAuthError("Passwords do not match")
      return
    }
    runAuth(async () => {
      await post("reset-password", { resetToken, password: authForm.password })
      // Back to sign in with the email filled in
      setResetToken("")
      clearPasswords()
      setMode("signin")
    })
  }

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken("")
    setRecruiter(null)
    setJobs([])
    setMode("signin")
  }

  const closeDelete = () => {
    setShowDelete(false)
    setDeletePassword("")
    setDeleteError("")
  }

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    setDeleting(true)
    setDeleteError("")
    try {
      await apiFetch(`${API}/me`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ password: deletePassword })
      }, { showError: false, toastId: "recruiter:delete-account" })
      closeDelete()
      handleLogout()
    } catch (err: any) {
      setDeleteError(err?.message || "Network error")
    } finally {
      setDeleting(false)
    }
  }

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault()
    setContactSaving(true)
    try {
      await apiFetch(`${API}/contact`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify(contactForm)
      }, { toastId: "recruiter:contact" })
      setShowContact(false)
      const updated = { ...recruiter!, ...contactForm }
      setRecruiter(updated)
      localStorage.setItem(USER_KEY, JSON.stringify(updated))
    } catch { /* toast shown */ } finally {
      setContactSaving(false)
    }
  }

  const openNewJob = () => {
    setEditingJob(null)
    setJobForm({ title: "", description: "", skills: "", city: "", hourlyRate: "" })
    setShowJobForm(true)
  }

  const openEditJob = (job: Job) => {
    setEditingJob(job)
    setJobForm({ title: job.title, description: job.description, skills: job.skills.join(", "), city: job.city || "", hourlyRate: job.hourlyRate || "" })
    setShowJobForm(true)
  }

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault()
    setJobLoading(true)
    try {
      const payload = { title: jobForm.title, description: jobForm.description, skills: jobForm.skills, city: jobForm.city, hourlyRate: jobForm.hourlyRate }
      if (editingJob) {
        await apiFetch(`${API}/jobs/${editingJob._id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeader() },
          body: JSON.stringify(payload)
        }, { toastId: "recruiter:job-update" })
      } else {
        await apiFetch(`${API}/jobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeader() },
          body: JSON.stringify(payload)
        }, { toastId: "recruiter:job-create" })
      }
      setShowJobForm(false)
      fetchJobs()
    } catch { /* toast shown */ } finally {
      setJobLoading(false)
    }
  }

  const handleDeleteJob = async (id: string) => {
    if (!confirm("Delete this job post?")) return
    try {
      await apiFetch(`${API}/jobs/${id}`, {
        method: "DELETE",
        headers: authHeader()
      }, { toastId: `recruiter:job-delete-${id}` })
      setJobs(j => j.filter(job => job._id !== id))
    } catch { /* toast shown */ }
  }

  // ── Sign in / create account screen ──
  if (!token || !recruiter) {
    const codeSent = `We sent a 6-digit code to ${authForm.email}. It expires in 10 minutes.`
    const subtitle = {
      signin: "Sign in to manage your job postings",
      signup: "Create an account to post jobs",
      verify: codeSent,
      forgot: "Enter your account email and we'll send you a 6-digit code to reset your password.",
      "forgot-code": codeSent,
      reset: "Choose a new password for your account.",
    }[mode]
    const field = (key: keyof typeof authForm, placeholder: string, type = "text", extra: Record<string, unknown> = {}) => (
      <Input type={type} placeholder={placeholder} aria-label={placeholder} value={authForm[key]} required className="h-11"
        onChange={e => setAuthForm(f => ({ ...f, [key]: e.target.value }))} {...extra} />
    )
    const codeField = (
      <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" aria-label="Verification code"
        className="h-12 text-center text-lg font-semibold tracking-[0.5em]" value={otp} required
        onChange={e => setOtp(e.target.value.replace(/\D/g, ""))} />
    )
    const submit = (label: string, busyLabel: string, disabled = false) => (
      <Button type="submit" className="w-full h-11 rounded-full font-semibold hover:opacity-90"
        style={{ background: BRAND_BTN }} disabled={authLoading || disabled}>
        {authLoading ? busyLabel : label}
      </Button>
    )
    const linkButton = "font-semibold text-[#165dd3] hover:underline disabled:opacity-50"
    const backToSignIn = (
      <p className="text-center text-sm">
        <button type="button" className={linkButton} onClick={() => switchMode("signin")}>Back to sign in</button>
      </p>
    )
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-gray-100 px-8 py-8">
          <div className="mb-6 text-center">
            <Briefcase className="h-10 w-10 mx-auto mb-2" style={{ color: BRAND }} />
            <h1 className="text-xl font-bold text-[#165dd3]">Recruiter Portal</h1>
            <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
          </div>

          {authError && (
            <p role="alert" className="mb-4 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{authError}</p>
          )}

          {mode === "signin" && (
            <form onSubmit={handleLogin} className="space-y-4">
              {field("email", "Email address", "email", { autoComplete: "email" })}
              {field("password", "Password", "password", { autoComplete: "current-password" })}
              <p className="-mt-1 text-right text-sm">
                <button type="button" className={linkButton} onClick={() => { clearPasswords(); switchMode("forgot") }}>Forgot password?</button>
              </p>
              {submit("Login", "Signing in…")}
              <p className="text-center text-sm text-gray-600">
                New to Neurocruit? <button type="button" className={linkButton} onClick={() => switchMode("signup")}>Create an account</button>
              </p>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={handleRegister} className="space-y-4">
              {field("name", "Full name", "text", { autoComplete: "name" })}
              {field("email", "Email address", "email", { autoComplete: "email" })}
              {field("password", "Password (at least 6 characters)", "password", { autoComplete: "new-password", minLength: 6 })}
              {field("confirmPassword", "Confirm password", "password", { autoComplete: "new-password", minLength: 6 })}
              <label className="flex items-start gap-2 text-[13px] leading-normal text-gray-600 cursor-pointer">
                <input type="checkbox" required className="w-4 h-4 mt-0.5 accent-[#165dd3] cursor-pointer" />
                <span>
                  I agree to the{" "}
                  <Link href="/terms" target="_blank" className="text-[#165dd3] hover:underline">Terms</Link> and{" "}
                  <Link href="/privacy-policy" target="_blank" className="text-[#165dd3] hover:underline">Privacy Policy</Link>.
                </span>
              </label>
              {submit("Create account", "Creating account…")}
              <p className="text-center text-sm text-gray-600">
                Already have an account? <button type="button" className={linkButton} onClick={() => switchMode("signin")}>Sign in</button>
              </p>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={handleVerify} className="space-y-4">
              {codeField}
              {submit("Verify & create account", "Verifying…", otp.length !== 6)}
              <p className="text-center text-sm text-gray-600">
                Didn&apos;t get the code? <button type="button" className={linkButton} disabled={authLoading} onClick={() => handleRegister()}>Resend</button>
              </p>
              <p className="text-center text-sm">
                <button type="button" className={linkButton} onClick={() => switchMode("signup")}>Back</button>
              </p>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              {field("email", "Email address", "email", { autoComplete: "email" })}
              {submit("Send code", "Sending code…")}
              {backToSignIn}
            </form>
          )}

          {mode === "forgot-code" && (
            <form onSubmit={handleForgotVerify} className="space-y-4">
              {codeField}
              {submit("Verify code", "Verifying…", otp.length !== 6)}
              <p className="text-center text-sm text-gray-600">
                Didn&apos;t get the code? <button type="button" className={linkButton} disabled={authLoading} onClick={() => handleForgot()}>Resend</button>
              </p>
              {backToSignIn}
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              {field("password", "New password (at least 6 characters)", "password", { autoComplete: "new-password", minLength: 6 })}
              {field("confirmPassword", "Confirm new password", "password", { autoComplete: "new-password", minLength: 6 })}
              {submit("Update password", "Updating…")}
              {backToSignIn}
            </form>
          )}
        </div>
      </main>
    )
  }

  // ── Dashboard screen ──
  return (
    <main className="min-h-screen bg-gray-50">
      {/* Top bar */}
      {/* On phones the buttons wrap below the name */}
      <div className="sticky top-0 z-10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <Briefcase className="h-6 w-6 shrink-0" style={{ color: BRAND }} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#165dd3] truncate">{recruiter.name}</p>
            <p className="text-xs text-gray-500 truncate">{recruiter.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowContact(true)} className="gap-1.5 text-xs">
            <Phone className="h-3.5 w-3.5" /> Contact Details
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowDelete(true)}
            className="gap-1.5 text-xs text-red-600 border-red-200 hover:bg-red-50">
            <UserX className="h-3.5 w-3.5" /> Delete Account
          </Button>
          <Button variant="outline" size="sm" onClick={handleLogout}
            className="gap-1.5 text-xs text-red-600 border-red-200 hover:bg-red-50">
            <LogOut className="h-3.5 w-3.5" /> Logout
          </Button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">

        {/* Contact details modal */}
        {showContact && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md px-8 py-7 mx-4">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-[#165dd3]">Contact Details</h2>
                <button onClick={() => setShowContact(false)}><X className="h-5 w-5 text-gray-400" /></button>
              </div>
              <form onSubmit={handleSaveContact} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Contact Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input className="pl-9 h-11" placeholder="contact@company.com" value={contactForm.contactEmail}
                      onChange={e => setContactForm(f => ({ ...f, contactEmail: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Contact Phone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input className="pl-9 h-11" placeholder="+1 555 000 0000" value={contactForm.contactPhone}
                      onChange={e => setContactForm(f => ({ ...f, contactPhone: e.target.value }))} />
                  </div>
                </div>
                <div className="flex gap-3 pt-1">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setShowContact(false)}>Cancel</Button>
                  <Button type="submit" className="flex-1 font-semibold" style={{ background: BRAND_BTN }} disabled={contactSaving}>
                    {contactSaving ? "Saving…" : "Save"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete account modal */}
        {showDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md px-8 py-7 mx-4">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-red-600">Delete Account</h2>
                <button onClick={closeDelete} aria-label="Close"><X className="h-5 w-5 text-gray-400" /></button>
              </div>
              <form onSubmit={handleDeleteAccount} className="space-y-4">
                <p className="text-sm text-gray-600">
                  This permanently deletes your recruiter account and all of your job posts. It can&apos;t be undone.
                </p>
                {deleteError && (
                  <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{deleteError}</p>
                )}
                <Input type="password" className="h-11" placeholder="Enter your password to confirm" aria-label="Password"
                  autoComplete="current-password" value={deletePassword} required
                  onChange={e => setDeletePassword(e.target.value)} />
                <div className="flex gap-3 pt-1">
                  <Button type="button" variant="outline" className="flex-1" onClick={closeDelete}>Cancel</Button>
                  <Button type="submit" className="flex-1 font-semibold bg-red-600 hover:bg-red-700 text-white" disabled={deleting}>
                    {deleting ? "Deleting…" : "Delete Account"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Job form modal */}
        {showJobForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg px-8 py-7 mx-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-[#165dd3]">{editingJob ? "Edit Job Post" : "New Job Post"}</h2>
                <button onClick={() => setShowJobForm(false)}><X className="h-5 w-5 text-gray-400" /></button>
              </div>
              <form onSubmit={handleSaveJob} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Job Title</label>
                  <Input className="h-11" placeholder="e.g. Senior Frontend Engineer" value={jobForm.title}
                    onChange={e => setJobForm(f => ({ ...f, title: e.target.value }))} required />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Job Description</label>
                  <RichTextEditor
                    value={jobForm.description}
                    onChange={v => setJobForm(f => ({ ...f, description: v }))}
                    placeholder="Describe the role, responsibilities, and requirements…"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
                    Skills <span className="normal-case text-gray-400">(comma-separated)</span>
                  </label>
                  <Input className="h-11" placeholder="React, TypeScript, Node.js" value={jobForm.skills}
                    onChange={e => setJobForm(f => ({ ...f, skills: e.target.value }))} />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">City</label>
                    <Input className="h-11" placeholder="e.g. New York" value={jobForm.city}
                      onChange={e => setJobForm(f => ({ ...f, city: e.target.value }))} />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">Hourly Rate</label>
                    <Input className="h-11" placeholder="e.g. $50/hr" value={jobForm.hourlyRate}
                      onChange={e => setJobForm(f => ({ ...f, hourlyRate: e.target.value }))} />
                  </div>
                </div>
                <div className="flex gap-3 pt-1">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setShowJobForm(false)}>Cancel</Button>
                  <Button type="submit" className="flex-1 font-semibold gap-1.5" style={{ background: BRAND_BTN }} disabled={jobLoading}>
                    <Check className="h-4 w-4" />
                    {jobLoading ? "Saving…" : editingJob ? "Update Job" : "Post Job"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Jobs list header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-[#165dd3]">Your Job Posts</h2>
            <p className="text-sm text-gray-500 mt-0.5">{jobs.length} post{jobs.length !== 1 ? "s" : ""}</p>
          </div>
          <Button onClick={openNewJob} className="gap-1.5 font-semibold" style={{ background: BRAND_BTN }}>
            <Plus className="h-4 w-4" /> New Job Post
          </Button>
        </div>

        {jobs.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Briefcase className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No job posts yet</p>
            <p className="text-sm mt-1">Click "New Job Post" to get started.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {jobs.map(job => (
              <div key={job._id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-[#165dd3] text-base">{job.title}</h3>
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{job.description.replace(/<[^>]+>/g, " ").trim()}</p>
                    {job.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {job.skills.map(s => (
                          <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-gray-400">
                      {job.city && (
                        <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{job.city}</span>
                      )}
                      {job.hourlyRate && (
                        <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" />{job.hourlyRate}</span>
                      )}
                      {job.recruiterName && (
                        <span className="flex items-center gap-1"><User className="h-3 w-3" />{job.recruiterName}</span>
                      )}
                      {job.contactEmail && (
                        <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{job.contactEmail}</span>
                      )}
                      {job.contactPhone && (
                        <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{job.contactPhone}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Button variant="outline" size="sm" onClick={() => openEditJob(job)}
                      className="h-8 px-2.5 gap-1 text-xs">
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleDeleteJob(job._id)}
                      className="h-8 px-2.5 gap-1 text-xs text-red-600 border-red-200 hover:bg-red-50">
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
