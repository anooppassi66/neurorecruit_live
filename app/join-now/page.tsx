import { redirect } from "next/navigation"

// Sign-in and sign-up moved to /login and /signup; this keeps old links working.
export default function JoinNowPage() {
  redirect("/login")
}
