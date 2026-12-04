import { createClient } from "@/lib/supabase/server";
import { Bell } from "lucide-react";

type Notification = {
  id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
};

export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return <div className="p-8">Please sign in to continue.</div>;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("status")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.status !== "approved") {
    return <div className="p-8 text-red-600">Your account is not approved to view notifications.</div>;
  }

  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, body, is_read, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return <div className="p-8 text-red-600">Could not load notifications: {error.message}</div>;

  const notifications = (data ?? []) as Notification[];

  return (
    <main className="p-5 md:p-8 max-w-4xl mx-auto">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><Bell size={22} /></div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500 mt-1">Notifications sent to your BuildTrack account.</p>
        </div>
      </div>
      {notifications.length === 0 ? (
        <div className="rounded-xl border bg-white p-6 text-sm text-slate-500">You have no notifications.</div>
      ) : (
        <div className="divide-y overflow-hidden rounded-xl border border-slate-200 bg-white">
          {notifications.map((item) => (
            <article key={item.id} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-semibold text-slate-900">{item.title}</h2>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{item.body}</p>
                  <p className="mt-2 text-xs text-slate-400">{new Date(item.created_at).toLocaleString()}</p>
                </div>
                {!item.is_read && <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">Unread</span>}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
