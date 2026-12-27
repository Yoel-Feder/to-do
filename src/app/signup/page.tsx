import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign up · To-do" };

export default async function SignupPage() {
  if (await getSession()) redirect("/");
  return <AuthForm mode="signup" />;
}
