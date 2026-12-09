import type { Metadata } from "next";

import { ProfilePicker } from "@/components/profiles/profile-picker";

export const metadata: Metadata = { title: "¿Quién va a mirar?" };

export default function ProfilesPage() {
  return <ProfilePicker />;
}
