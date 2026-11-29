import type { Metadata } from "next";
import { TeacherDemo } from "@showcase/teacher-demo";

export const metadata: Metadata = { title: "Teacher demo", robots: { index: false, follow: true } };

export default function TeacherDemoPage() {
  return <TeacherDemo />;
}
