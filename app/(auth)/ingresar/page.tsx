import type { Metadata } from "next";

import { SignInScreen } from "@/components/accounts/sign-in-screen";

export const metadata: Metadata = { title: "Ingresar" };

export default function SignInPage() {
  return <SignInScreen />;
}
