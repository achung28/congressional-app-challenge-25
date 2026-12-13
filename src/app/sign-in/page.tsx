import type { Metadata } from "next"
import { SignInForm } from "@/components/authentication"
export const metadata: Metadata = { title: "Sign In" }

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <SignInForm />
      </div>
    </div>
  )
}
