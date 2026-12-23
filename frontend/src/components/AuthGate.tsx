import { FormEvent, ReactNode, useEffect, useState } from "react";
import { apiFetch, clearAccessToken, saveAccessToken } from "../lib/api";

type AuthState = "checking" | "authenticated" | "login" | "unavailable";

export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>("checking");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function checkSession() {
    setState("checking");
    setError("");
    try {
      const response = await apiFetch("/api/auth/session");
      if (response.ok) setState("authenticated");
      else if (response.status === 401) {
        clearAccessToken();
        setState("login");
      } else {
        setState("unavailable");
        setError("The application access service is not configured correctly.");
      }
    } catch {
      setState("unavailable");
      setError("Unable to reach the backend. Please try again in a moment.");
    }
  }

  useEffect(() => {
    void checkSession();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const data = await response.json() as { token?: string; error?: { message?: string } };
      if (!response.ok || !data.token) throw new Error(data.error?.message || "Unable to sign in.");
      saveAccessToken(data.token);
      setPassword("");
      setState("authenticated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  if (state === "authenticated") return <>{children}</>;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-8">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-lg font-semibold text-white">S</div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Smart Resume Screener</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {state === "unavailable" ? "Backend unavailable" : state === "checking" ? "Checking access…" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {state === "login" ? "Enter the demo access password to open the recruiter workspace." : state === "unavailable" ? "The application could not verify access." : "Connecting to your secure workspace."}
          </p>
        </div>

        {state === "login" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              Access password
              <input type="password" autoComplete="current-password" value={password}
                onChange={(event) => setPassword(event.target.value)} required
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                placeholder="Enter access password" />
            </label>
            <button disabled={submitting} className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? "Signing in…" : "Open workspace"}
            </button>
          </form>
        )}

        {(state === "checking" || state === "unavailable") && (
          <button onClick={() => void checkSession()} className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50">
            {state === "checking" ? "Please wait…" : "Retry connection"}
          </button>
        )}

        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <p className="mt-6 text-xs leading-5 text-slate-500">Portfolio demo only. Do not upload real or confidential candidate information.</p>
      </section>
    </main>
  );
}
