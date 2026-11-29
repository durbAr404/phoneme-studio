import type { Metadata } from "next";
import { GraduationCap, Eye } from "lucide-react";
import { DemoGate } from "@showcase/demo-gate";
import { LinkButton } from "@/components/ui";

export const metadata: Metadata = { title: "Teacher sign in", robots: { index: false, follow: false } };

export default function TeacherSignInPage() {
  return (
    <DemoGate
      icon={<GraduationCap className="size-6" />}
      title="Teacher sign in"
      intro="Teacher accounts keep games in the cloud and show how a class did."
      why="Teacher accounts are built, but sign-in is switched off on this public site because it isn't run by a school or organisation. You don't need an account: games save in your browser, and a save code moves them to another device. To see what a teacher account looks like, open the demo."
      includes={[
        "Sign in with Google; no passwords are stored",
        "Games sync to your account and follow you to any device",
        "Class results: plays, average score, time taken and the hardest words",
        "Students still never need an account; nicknames are optional",
      ]}
      action={
        <div className="space-y-3">
          <LinkButton href="/teacher-demo" variant="primary" size="lg" className="w-full"><Eye className="size-5" /> View teacher demo</LinkButton>
          <p className="text-center text-sm text-ink-soft">Read-only, with made-up sample data.</p>
        </div>
      }
    />
  );
}
