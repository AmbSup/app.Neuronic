import { redirect } from "next/navigation";
import { Sidebar } from "@/components/operator/sidebar";
import { createClient } from "@/lib/supabase/server";

export default async function OperatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const role = profile?.role;
  if (role !== "admin" && role !== "operator" && role !== "viewer") {
    redirect("/login?reason=forbidden");
  }

  return (
    <div className="min-h-screen bg-surface">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <main className="relative z-10 min-h-screen lg:ml-64">
        {children}
      </main>
    </div>
  );
}
