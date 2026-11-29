import type { Metadata } from "next";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { AdminDemoButton, DemoGate } from "@showcase/demo-gate";

export const metadata: Metadata = { title: "Admin Login", robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return (
    <DemoGate
      icon={<Lock className="size-6" />}
      title="Admin Login"
      intro="This is where a site owner would sign in to run Phoneme Studio."
      why="Phoneme Studio isn't an organisation's website, so there's no staff team to give admin accounts to. The admin system is fully built and tested, but sign-in is switched off on this public site. Instead, you can explore a read-only demo of the dashboard with sample data."
      includes={[
        "Google sign-in with server-side sessions and role checks (admin, teacher, demo)",
        "Moderation of games and word lists, with a review queue",
        "Live system health: request rates, error rates, slow endpoints and Core Web Vitals",
        "Security view: failed sign-ins, lockouts, rate limits and an audit log of every change",
        "Site settings, such as feature switches and a maintenance banner",
      ]}
      action={<Suspense><AdminDemoButton /></Suspense>}
    />
  );
}
