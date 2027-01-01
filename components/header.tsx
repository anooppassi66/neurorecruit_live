"use client"

import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import type { RootState } from "@/store"
import { logout, setCredentials } from "@/store/authSlice"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Menu, User, X } from "lucide-react"
import { homeFor } from "@/components/auth-shell"
import { DeleteAccountDialog, UpdatePasswordDialog } from "@/components/account-dialogs"

// Header tabs for each account type; community users only get the community pages
const NAV = {
  jobseeker: [["/my-profile", "Profile"], ["/resume", "Upload Resume"], ["/job-match", "Job Match"], ["/job-search", "Job Search"], ["/technical-posts", "Technology Community"]],
  community: [["/technical-posts", "Technology Community"], ["/community-profile", "Profile"]],
}
const JOBSEEKER_ONLY = ["/my-profile", "/resume", "/job-match"]

export default function Header() {
  const pathname = usePathname()
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [dialog, setDialog] = useState<"password" | "delete" | null>(null)
  const dispatch = useDispatch()
  const tokenFromStore = useSelector((s: RootState) => s.auth.token)
  const userFromStore = useSelector((s: RootState) => s.auth.user)

  useEffect(() => {
    const token = tokenFromStore || localStorage.getItem('token')
    const userData = userFromStore || (localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user') as string) : null)
    if (token && userData) {
      setUser(userData)
      if (!userFromStore) {
        dispatch(setCredentials({ token, user: userData }))
      }
    } else {
      setUser(null)
    }
  }, [tokenFromStore, userFromStore, dispatch])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    dispatch(logout())
    router.push('/')
  }

  // Close the mobile menu when the page changes
  useEffect(() => setMenuOpen(false), [pathname])

  const isCommunity = user?.role === "community"
  useEffect(() => {
    if (isCommunity && JOBSEEKER_ONLY.includes(pathname)) router.replace("/technical-posts")
  }, [isCommunity, pathname, router])

  const isHide = pathname === '/my-profile'
  const links = NAV[isCommunity ? "community" : "jobseeker"]
  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-gray-200" style={{'backgroundColor' : '#165dd3','padding':'5px'}}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo: signed-in users go to their dashboard */}
          <Link href={user ? homeFor(user) : "/"} className="flex items-center gap-2">
            <Image
              src="/neurocruit-logo-rectangle.png"
              alt="NEUROCRUIT"
              width={250}
              height={50}
              className="mt-2 w-[170px] sm:w-[250px]"
              priority
            />
          </Link>

          {/* Navigation */}
          <nav className="hidden lg:flex items-center gap-6 xl:gap-8">
            {links.map(([href, label]) => (
              <Link key={href} href={href} className="text-sm font-medium text-white hover:text-blue-200 transition">
                {label}
              </Link>
            ))}
          </nav>

          {/* User Actions */}
          <div className="flex items-center gap-2 sm:gap-4">
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="inline-flex items-center gap-2 rounded-md border px-2 py-1">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src="/placeholder-user.jpg" alt={user.name || "User"} />
                      <AvatarFallback><User className="h-4 w-4" /></AvatarFallback>
                    </Avatar>
                    <span className="hidden sm:inline text-sm text-gray-700" style={{'color':'#fff'}}>{user.name}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-48" align="end">
                  <DropdownMenuItem onClick={() => router.push(isCommunity ? '/community-profile' : '/my-profile')}>
                    My Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setDialog("password")}>
                    Update Password
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}>
                    Delete Account
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              !isHide && (
                <Link href="/signup">
                  <Button className="text-indigo-600 text-white font-medium">
                    Join Now
                  </Button>
                </Link>
              )
            )}
            {/* Small screens: the tabs collapse behind this toggle */}
            <button type="button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-controls="dashboard-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"} className="lg:hidden -mr-2 p-2 text-white">
              {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="dashboard-menu" className="lg:hidden flex flex-col gap-1 border-t border-white/20 py-2">
            {links.map(([href, label]) => (
              <Link key={href} href={href} onClick={() => setMenuOpen(false)} aria-current={pathname === href ? "page" : undefined}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium text-white transition hover:bg-white/10 ${pathname === href ? "bg-white/15" : ""}`}>
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {user && (
        <>
          <UpdatePasswordDialog open={dialog === "password"} onOpenChange={(open) => setDialog(open ? "password" : null)}
            token={(tokenFromStore || localStorage.getItem('token'))!} />
          <DeleteAccountDialog open={dialog === "delete"} onOpenChange={(open) => setDialog(open ? "delete" : null)}
            token={(tokenFromStore || localStorage.getItem('token'))!} onDeleted={() => { setDialog(null); handleLogout() }} />
        </>
      )}
    </header>
  )
}
