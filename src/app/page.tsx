import { getCurrentUser } from "@/lib/auth";
import RisbaStudioApp from "@/components/RisbaStudioApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  return <RisbaStudioApp initialUser={user} />;
}
