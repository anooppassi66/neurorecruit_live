"use client"

// Shared layout and form pieces for the job seeker /login and /signup pages,
// styled after recruit.neurocruit.ai/signup.
import Image from "next/image"
import Link from "next/link"
import { useEffect, useId, useState } from "react"
import { useRouter } from "next/navigation"
import { useDispatch, useSelector } from "react-redux"
import { Eye, EyeOff } from "lucide-react"
import { apiFetch } from "@/lib/api"
import { PoweredBy } from "@/components/powered-by"
import { API_BASE } from "@/lib/config"
import { setCredentials, logout } from "@/store/authSlice"
import type { RootState } from "@/store"

const POINTS: { title?: string; body?: string; tagline?: string }[] = [
  {
    body: "Sign up and create your profile, update your skills, and upload your CV. Let us know the type of role you're seeking, and Neurocruit will match you with relevant job opportunities, including exclusive positions that may not be publicly advertised.",
    tagline: "Your next career opportunity starts here!",
  },
  {
    title: "Let the Right Opportunity Find You",
    body: "You don't have to spend all your time searching for your next job. Create your profile, tell us what you're looking for, and let Neurocruit help connect you with potential employers.",
    tagline: "Your talent deserves the right opportunity. Let's make your next career move happen.",
  },
  {
    title: "More Than a Job Search. A Smarter Path to Your Next Opportunity.",
  },
]

export const LINK = "font-semibold text-[#165DD3] hover:underline"

const FIELD =
  "w-full h-12 px-3.5 rounded-[10px] border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#165DD3] focus:shadow-[0_0_0_4px_rgba(22,93,211,0.12)]"

export function isTokenValid(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]))
    return payload.exp * 1000 > Date.now()
  } catch {
    return false
  }
}

export function postAuth(path: string, body: object, toastId: string) {
  return apiFetch<any>(`${API_BASE}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }, { toastId })
}

// Where each account type lands after signing in
export const homeFor = (user: { role?: string } | null) => (user?.role === "community" ? "/technical-posts" : "/my-profile")

// Sends a signed-in visitor on to their home page and clears an expired token.
// Returns the function that stores a new session after login or signup.
export function useAuthSession() {
  const router = useRouter()
  const dispatch = useDispatch()
  const tokenFromStore = useSelector((s: RootState) => s.auth.token)

  useEffect(() => {
    const token = tokenFromStore || localStorage.getItem("token")
    if (!token) return
    if (isTokenValid(token)) {
      router.push(homeFor(JSON.parse(localStorage.getItem("user") || "null")))
    } else {
      localStorage.removeItem("token")
      localStorage.removeItem("user")
      dispatch(logout())
    }
  }, [router, tokenFromStore, dispatch])

  return (data: { token: string; user: any }) => {
    dispatch(setCredentials({ token: data.token, user: data.user }))
    localStorage.setItem("token", data.token)
    localStorage.setItem("user", JSON.stringify(data.user))
    router.push(homeFor(data.user))
  }
}

function Point({ n, title, body, tagline }: { n: number } & (typeof POINTS)[number]) {
  return (
    <li className="flex gap-3 bg-white border border-[#eef2f6] rounded-2xl p-[18px] shadow-[0_8px_40px_rgba(15,23,42,0.07)]">
      <span className="flex-none w-[22px] h-[22px] rounded-full flex items-center justify-center text-[11px] font-bold bg-[#165DD3] text-white">
        {n}
      </span>
      <div className="flex flex-col gap-1.5 text-[13px] leading-relaxed text-slate-600">
        {title && <strong className="text-sm leading-snug text-slate-900">{title}</strong>}
        {body && <p className="m-0">{body}</p>}
        {tagline && <p className="m-0 font-semibold text-[#165DD3]">{tagline}</p>}
      </div>
    </li>
  )
}

export function AuthShell({ navAction, children }: {
  navAction: { href: string; label: string; filled?: boolean }
  children: React.ReactNode
}) {
  return (
    <div
      className="min-h-screen w-full flex flex-col text-slate-900"
      style={{
        backgroundColor: "#fafafa",
        backgroundImage: "radial-gradient(rgba(15,23,42,0.13) 1px, transparent 1.2px)",
        backgroundSize: "22px 22px",
      }}
    >
      <header className="bg-white border-b border-slate-100 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-3">
        <Link href="/" className="flex-none">
          <Image src="/neurocruit_logo_rectangle.png" alt="Neurocruit" width={160} height={44} priority className="h-11 w-auto" />
        </Link>
        <nav className="flex items-center gap-7 text-sm font-medium">
          <Link href="/" className="hidden sm:inline text-slate-700 hover:text-[#165DD3]">Home</Link>
          <a href="https://recruit.neurocruit.ai/signup" className="hidden sm:inline text-slate-700 hover:text-[#165DD3]">For recruiters</a>
          <Link
            href={navAction.href}
            className={`px-[18px] py-2.5 rounded-[10px] font-semibold transition-colors border border-[#165DD3] ${
              navAction.filled ? "bg-[#165DD3] text-white hover:bg-[#1150E0]" : "text-[#165DD3] hover:bg-[#165DD3]/5"
            }`}
          >
            {navAction.label}
          </Link>
        </nav>
      </header>

      <div className="flex-1 relative overflow-hidden flex flex-col items-center px-4 sm:px-8 pt-10 pb-9 gap-7">
        <svg
          className="absolute left-1/2 top-1/2 w-[900px] h-[900px] -ml-[450px] -mt-[470px] pointer-events-none"
          viewBox="0 0 900 900"
          aria-hidden="true"
        >
          <circle cx="450" cy="450" r="250" fill="none" stroke="#165DD3" strokeOpacity="0.10" strokeWidth="1.5" />
          <circle cx="450" cy="450" r="340" fill="none" stroke="#165DD3" strokeOpacity="0.08" strokeWidth="1.5" strokeDasharray="4 10" />
          <circle cx="450" cy="450" r="430" fill="none" stroke="#165DD3" strokeOpacity="0.06" strokeWidth="1.5" />
          <circle cx="790" cy="450" r="5" fill="#0891B2" fillOpacity="0.4" />
          <circle cx="146" cy="660" r="5" fill="#059669" fillOpacity="0.4" />
        </svg>

        <div className="relative text-center flex flex-col gap-2.5 max-w-[820px]">
          <span className="self-center text-xs font-semibold tracking-[0.14em] px-3 py-1.5 rounded-full text-[#165DD3] bg-[#165DD3]/10">
            FOR JOB SEEKERS
          </span>
          <h1 className="m-0 text-3xl sm:text-[40px] leading-[1.15] font-bold tracking-[-0.02em] text-balance">
            What position are you interested in pursuing for your{" "}
            <span className="text-[#165DD3]">next career opportunity?</span>
          </h1>
        </div>

        {/* Wide screens: points 1 | form | points 2–3. Narrower: the points stack under the form. */}
        <div className="relative w-full max-w-[1200px] grid grid-cols-[minmax(0,460px)] justify-center gap-5 xl:grid-cols-[290px_460px_290px] xl:gap-x-10 xl:items-center">
          <main className="xl:col-start-2 xl:row-start-1 bg-white border border-slate-100 rounded-3xl p-6 sm:p-8 shadow-[0_24px_70px_rgba(15,23,42,0.12)] flex flex-col gap-4">
            {children}
          </main>
          <ol className="xl:col-start-1 xl:row-start-1 m-0 p-0 list-none flex flex-col gap-5">
            <Point n={1} {...POINTS[0]} />
          </ol>
          <ol start={2} className="xl:col-start-3 xl:row-start-1 m-0 p-0 list-none flex flex-col gap-5">
            <Point n={2} {...POINTS[1]} />
            <Point n={3} {...POINTS[2]} />
          </ol>
        </div>
      </div>

      <footer className="flex flex-col items-center gap-2 text-center text-xs text-slate-500 pb-5">
        <PoweredBy />
        © {new Date().getFullYear()} Neurocruit. All rights reserved.
      </footer>
    </div>
  )
}

export function CardHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2 className="m-0 text-[26px] font-bold tracking-[-0.02em]">{title}</h2>
      <p className="m-0 text-sm text-slate-500">{subtitle}</p>
    </div>
  )
}

export function FormError({ message }: { message: string }) {
  if (!message) return null
  return (
    <div role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-[10px] px-3 py-2">
      {message}
    </div>
  )
}

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; aside?: React.ReactNode }

export function Field({ label, aside, className, ...input }: FieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-[7px]">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-semibold">{label}</label>
        {aside}
      </div>
      <input id={id} className={`${FIELD} ${className ?? ""}`} {...input} />
    </div>
  )
}

export function PasswordField({ label, aside, ...input }: Omit<FieldProps, "type" | "className">) {
  const id = useId()
  const [show, setShow] = useState(false)
  return (
    <div className="flex flex-col gap-[7px]">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-semibold">{label}</label>
        {aside}
      </div>
      <div className="relative">
        <input id={id} type={show ? "text" : "password"} className={`${FIELD} pr-[46px]`} {...input} />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-0.5 top-0.5 w-11 h-11 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-50"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  )
}

export function SubmitButton({ children, disabled }: { children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="h-[50px] rounded-xl bg-[#155DFC] text-white text-[15px] font-semibold cursor-pointer shadow-[0_8px_20px_rgba(21,93,252,0.25)] transition hover:bg-[#1150E0] hover:-translate-y-0.5 disabled:opacity-70 disabled:cursor-default disabled:translate-y-0"
    >
      {children}
    </button>
  )
}
