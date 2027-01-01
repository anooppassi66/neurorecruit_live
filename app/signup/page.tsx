"use client"

import Link from "next/link"
import { useState } from "react"
import { AuthShell, CardHeading, Field, FormError, LINK, PasswordField, SubmitButton, postAuth, useAuthSession } from "@/components/auth-shell"

export default function SignupPage() {
  const signIn = useAuthSession()
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" })
  const [role, setRole] = useState<"jobseeker" | "community">("jobseeker")
  // false = signup form, true = enter the code emailed to form.email
  const [verifying, setVerifying] = useState(false)
  const [otp, setOtp] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const run = async (action: () => Promise<void>) => {
    setLoading(true)
    setError("")
    try {
      await action()
    } catch (err: any) {
      setError(err?.message || "Network error")
    } finally {
      setLoading(false)
    }
  }

  const register = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match")
      return
    }
    run(async () => {
      await postAuth("register", { name: form.name, email: form.email, password: form.password, role }, "auth:register")
      setOtp("")
      setVerifying(true)
    })
  }

  const verify = (e: React.FormEvent) => {
    e.preventDefault()
    run(async () => {
      signIn(await postAuth("register/verify-otp", { email: form.email, otp }, "auth:register-verify"))
    })
  }

  return (
    <AuthShell navAction={{ href: "/login", label: "Sign in" }}>
      {!verifying ? (
        <>
          <CardHeading
            title="Create your account"
            subtitle={role === "community"
              ? "Sign up to share technical posts with the Neurocruit community."
              : "Sign up to build your job seeker profile."}
          />
          <div role="radiogroup" aria-label="Account type" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {([["jobseeker", "Job seeker"], ["community", "Tech community"]] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={role === value}
                onClick={() => setRole(value)}
                className={`h-10 rounded-lg text-sm font-semibold transition ${
                  role === value ? "bg-white text-[#165DD3] shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <FormError message={error} />
          <form onSubmit={register} className="flex flex-col gap-3.5">
            <Field
              label="Full name"
              placeholder="Jane Cooper"
              autoComplete="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <Field
              label="Email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <PasswordField
                label="Password"
                placeholder="6+ characters"
                autoComplete="new-password"
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
              <PasswordField
                label="Confirm password"
                placeholder="Repeat it"
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                required
              />
            </div>
            <label className="flex items-start gap-2 text-[13px] leading-normal text-slate-600 cursor-pointer">
              <input type="checkbox" required className="w-4 h-4 mt-0.5 accent-[#165DD3] cursor-pointer" />
              <span>
                I agree to the{" "}
                <Link href="/terms" target="_blank" className="text-[#165DD3] hover:underline">Terms</Link> and{" "}
                <Link href="/privacy-policy" target="_blank" className="text-[#165DD3] hover:underline">Privacy Policy</Link>.
              </span>
            </label>
            <SubmitButton disabled={loading}>{loading ? "Creating account…" : "Create account"}</SubmitButton>
          </form>
          <p className="m-0 text-center text-sm text-slate-600">
            Already have an account? <Link href="/login" className={LINK}>Sign in</Link>
          </p>
        </>
      ) : (
        <>
          <CardHeading
            title="Verify your email"
            subtitle={`We sent a 6-digit code to ${form.email}. It expires in 10 minutes.`}
          />
          <FormError message={error} />
          <form onSubmit={verify} className="flex flex-col gap-3.5">
            <Field
              label="Verification code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              className="text-center text-lg font-semibold tracking-[0.5em]"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              required
            />
            <SubmitButton disabled={loading || otp.length !== 6}>
              {loading ? "Verifying…" : "Verify & create account"}
            </SubmitButton>
          </form>
          <p className="m-0 text-center text-sm text-slate-600">
            Didn&apos;t get the code?{" "}
            <button type="button" onClick={() => register()} disabled={loading} className={`${LINK} disabled:opacity-50`}>
              Resend
            </button>
          </p>
          <p className="m-0 text-center text-sm">
            <button type="button" onClick={() => { setVerifying(false); setError("") }} className={LINK}>
              Back
            </button>
          </p>
        </>
      )}
    </AuthShell>
  )
}
