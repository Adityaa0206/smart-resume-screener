import { FormEvent, ReactNode, useEffect, useState } from "react";
import { apiFetch, clearAccessToken, saveAccessToken } from "../lib/api";

type AuthState = "checking" | "authenticated" | "login" | "unavailable";
type AuthUser = { id: string; name: string; email: string };

export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>("checking");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function checkSession() {
    setState("checking");
    try {
      const response = await apiFetch("/api/auth/session");
      if (response.ok) {
        const data = await response.json() as { user: AuthUser };
        setUser(data.user);
        setState("authenticated");
      } else {
        clearAccessToken();
        setState(response.status === 401 ? "login" : "unavailable");
        if (response.status !== 401) setError("The authentication service is unavailable.");
      }
    } catch {
      setState("unavailable");
      setError("Unable to reach the backend. Please try again.");
    }
  }

  useEffect(() => { void checkSession(); }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = mode === "register" ? { name, email, password } : { email, password };
      const response = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json() as { token?: string; user?: AuthUser; error?: { message?: string } };
      if (!response.ok || !data.token || !data.user) throw new Error(data.error?.message || "Unable to authenticate.");
      saveAccessToken(data.token);
      setUser(data.user);
      setPassword("");
      setState("authenticated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to authenticate.");
    } finally {
      setSubmitting(false);
    }
  }

  function signOut() {
    void apiFetch("/api/auth/logout", { method: "POST" });
    clearAccessToken();
    setUser(null);
    setState("login");
    setMode("login");
  }

  if (state === "authenticated") {
    return (
      <>
        <div className="fixed right-5 top-3 z-50 flex items-center gap-3 rounded-full border border-slate-200 bg-white/95 py-1.5 pl-3 pr-1.5 shadow-sm">
          <span className="hidden text-xs text-slate-600 sm:inline">{user?.name}</span>
          <button onClick={signOut} className="rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700">Sign out</button>
        </div>
        {children}
      </>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-7">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-lg font-semibold text-white">S</div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Smart Resume Screener</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {state === "checking" ? "Checking your session…" : state === "unavailable" ? "Backend unavailable" : mode === "register" ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {mode === "register" ? "Create a private workspace for your resume screening." : "Sign in to access your private recruiter workspace."}
          </p>
        </div>
        {state === "login" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <label className="block text-sm font-medium text-slate-700">Name
                <input value={name} onChange={e => setName(e.target.value)} required maxLength={80} autoComplete="name" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500" placeholder="Your name" />
              </label>
            )}
            <label className="block text-sm font-medium text-slate-700">Email
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="email" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500" placeholder="you@example.com" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Password
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === "register" ? 10 : 1} maxLength={128} autoComplete={mode === "register" ? "new-password" : "current-password"} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500" placeholder={mode === "register" ? "At least 10 characters" : "Your password"} />
            </label>
            <button disabled={submitting} className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60">
              {submitting ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}
            </button>
          </form>
        )}
        {state === "unavailable" && <button onClick={() => void checkSession()} className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-800">Retry connection</button>}
        {state === "login" && (
          <p className="mt-5 text-center text-sm text-slate-600">
            {mode === "register" ? "Already have an account? " : "New here? "}
            <button type="button" onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); }} className="font-semibold text-slate-900 underline underline-offset-4">
              {mode === "register" ? "Sign in" : "Create an account"}
            </button>
          </p>
        )}
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <p className="mt-6 text-xs leading-5 text-slate-500">Your screening history is private to your account. Use synthetic or authorized candidate data only.</p>
      </section>
    </main>
  );
}
