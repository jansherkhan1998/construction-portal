import { Bot, Construction } from "lucide-react";

export default function AIAssistantPage() {
  return (
    <main className="mx-auto max-w-4xl p-5 md:p-8">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><Bot size={24} /></div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Assistant</h1>
          <p className="mt-1 text-sm text-slate-500">BuildTrack construction support workspace.</p>
        </div>
      </div>
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <Construction className="mb-3 text-slate-400" size={28} />
        <h2 className="font-semibold text-slate-900">AI Assistant workspace</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          This page is ready for the BuildTrack AI Assistant module. The assistant experience has not been connected yet.
        </p>
      </section>
    </main>
  );
}
