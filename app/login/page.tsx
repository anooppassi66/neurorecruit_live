"use client"

import Link from "next/link"
import { useState } from "react"
import { AuthShell, CardHeading, Field, FormError, LINK, PasswordField, SubmitButton, postAuth, useAuthSession } from "@/components/auth-shell"

// "signin", then the forgot-password steps: enter email → enter code → set a new password
type View = "signin" | "email" | "code" | "reset"

const HEADINGS: Record<Exclude<View, "signin">, string> = {
  email: "Forgot password?",
  code: "Enter verification code",
  reset: "Set a new password",
}

export default function LoginPage() {
  const signIn = useAuthSession()
  const [view, setView] = useState<View>("signin")
  const [login, setLogin] = useState({ email: "", password: "" })
  const [forgotEmail, setForgotEmail] = useState("")
  const [otp, setOtp] = useState("")
  const [resetToken, setResetToken] = useState("")
  const [newPwd, setNewPwd] = useState({ password: "", confirmPassword: "" })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const go = (next: View) => {
    setView(next)
    setError("")
  }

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

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    run(async () => signIn(await postAuth("login", login, "auth:login")))
  }

  const openForgot = () => {
    setForgotEmail(login.email)
    setOtp("")
    setResetToken("")
    setNewPwd({ password: "", confirmPassword: "" })
    go("email")
  }

  const sendCode = (e?: React.FormEvent) => {
    e?.preventDefault()
    run(async () => {
      await postAuth("forgot-password", { email: forgotEmail }, "auth:forgot")
      setOtp("")
      setView("code")
    })
  }

  const verifyCode = (e: React.FormEvent) => {
    e.preventDefault()
    run(async () => {
      const data = await postAuth("verify-otp", { email: forgotEmail, otp }, "auth:verify-otp")
      setResetToken(data.resetToken)
      setView("reset")
    })
  }

  const resetPassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (newPwd.password !== newPwd.confirmPassword) {
      setError("Passwords do not match")
      return
    }
    run(async () => {
      await postAuth("reset-password", { resetToken, password: newPwd.password }, "auth:reset-password")
      setLogin({ email: forgotEmail, password: "" })
      setView("signin")
    })
  }

  const backToSignIn = (
    <p className="m-0 text-center text-sm text-slate-600">
      Remembered your password?{" "}
      <button type="button" onClick={() => go("signin")} className={LINK}>Back to sign in</button>
    </p>
  )

  return (
    <AuthShell navAction={{ href: "/signup", label: "Create account", filled: true }}>
      {view === "signin" ? (
        <CardHeading title="Sign in" subtitle="Access your job seeker profile." />
      ) : (
        <CardHeading
          title={HEADINGS[view]}
          subtitle={
            view === "email" ? "Enter your email and we'll send you a 6-digit code."
            : view === "code" ? `We sent a 6-digit code to ${forgotEmail}. It expires in 10 minutes.`
            : "Choose a new password for your account."
          }
        />
      )}
      <FormError message={error} />

      {view === "signin" && (
        <>
          <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
            <Field
              label="Email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={login.email}
              onChange={(e) => setLogin({ ...login, email: e.target.value })}
              required
            />
            <PasswordField
              label="Password"
              aside={<button type="button" onClick={openForgot} className="text-[13px] font-medium text-[#165DD3] hover:underline">Forgot password?</button>}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={login.password}
              onChange={(e) => setLogin({ ...login, password: e.target.value })}
              required
            />
            <SubmitButton disabled={loading}>{loading ? "Signing in…" : "Sign in"}</SubmitButton>
          </form>
          <p className="m-0 text-center text-sm text-slate-600">
            New to Neurocruit? <Link href="/signup" className={LINK}>Create an account</Link>
          </p>
        </>
      )}

      {view === "email" && (
        <>
          <form onSubmit={sendCode} className="flex flex-col gap-3.5">
            <Field
              label="Email"
              type="email"
              placeholder="Enter your registered email"
              autoComplete="email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              required
            />
            <SubmitButton disabled={loading}>{loading ? "Sending code…" : "Send verification code"}</SubmitButton>
          </form>
          {backToSignIn}
        </>
      )}

      {view === "code" && (
        <>
          <form onSubmit={verifyCode} className="flex flex-col gap-3.5">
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
            <SubmitButton disabled={loading || otp.length !== 6}>{loading ? "Verifying…" : "Verify code"}</SubmitButton>
          </form>
          <p className="m-0 text-center text-sm text-slate-600">
            Didn&apos;t get the code?{" "}
            <button type="button" onClick={() => sendCode()} disabled={loading} className={`${LINK} disabled:opacity-50`}>
              Resend
            </button>
          </p>
          {backToSignIn}
        </>
      )}

      {view === "reset" && (
        <form onSubmit={resetPassword} className="flex flex-col gap-3.5">
          <PasswordField
            label="New password"
            placeholder="6+ characters"
            autoComplete="new-password"
            minLength={6}
            value={newPwd.password}
            onChange={(e) => setNewPwd({ ...newPwd, password: e.target.value })}
            required
          />
          <PasswordField
            label="Confirm new password"
            placeholder="Repeat it"
            autoComplete="new-password"
            minLength={6}
            value={newPwd.confirmPassword}
            onChange={(e) => setNewPwd({ ...newPwd, confirmPassword: e.target.value })}
            required
          />
          <SubmitButton disabled={loading}>{loading ? "Updating…" : "Update password"}</SubmitButton>
        </form>
      )}
    </AuthShell>
  )
}
