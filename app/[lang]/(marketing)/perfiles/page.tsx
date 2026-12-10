import { ProfilePicker } from "@/components/profiles/profile-picker";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "¿Quién va a mirar?" },
  en: { title: "Who's watching?" },
});

export default function ProfilesPage() {
  return <ProfilePicker />;
}
