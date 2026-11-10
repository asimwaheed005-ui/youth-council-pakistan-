"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useDocumentTitle } from "@/lib/hooks";
import { AuthHeading } from "@/components/auth/auth-ui";

// Public sign-up is disabled: accounts are created by administrators
// from Admin → Users & roles. This page stays so old links don't 404.
export default function SignupPage() {
  useDocumentTitle("Accounts");
  return (
    <>
      <AuthHeading eyebrow="Accounts" title="Sign-up is by invitation">
        Accounts are created by the Youth Council Pakistan team. If you need access, please get in touch and we&apos;ll set one up for you.
      </AuthHeading>
      <div className="flex flex-col gap-3">
        <Link href="/login" className="btn btn-primary btn-lg w-full">Sign in <ArrowRight className="h-4 w-4" /></Link>
        <Link href="/contact" className="btn btn-outline btn-lg w-full">Contact us</Link>
      </div>
    </>
  );
}
