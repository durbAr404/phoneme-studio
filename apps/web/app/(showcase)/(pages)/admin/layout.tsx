import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { serverApi } from "@/lib/server-api";
import type { Me } from "@/lib/types";
import { AdminNav } from "@showcase/admin/admin-nav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Server-side gate: non-admins never receive admin page markup. The API checks the role again on every call. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await serverApi<Me>("/auth/me");
  if (!me || (me.role !== "admin" && me.role !== "demo")) redirect("/admin-login?next=/admin");
  return (
    <div className="pt-4">
      <AdminNav demo={me.role === "demo"} email={me.user?.email} />
      {children}
    </div>
  );
}
