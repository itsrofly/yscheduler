import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Brand } from "./DashboardHeader";
import { useLogin } from "../services/useLogin";

export type AuthMode = "login" | "signup";

export function AuthPage({
  mode,
  setMode,
  onSubmit,
}: {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  onSubmit: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const { login, loading } = useLogin();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setError("");
    const response = await login(email, password);
    if (response.error) {
      setError(response.error);
      return;
    }
    onSubmit();
  };

  return (
    <main className="grid min-h-screen place-items-center bg-(--canvas) px-4 py-10 text-(--text)">
      <section className="w-full max-w-97.5">
        <Brand onClick={() => setMode("login")} />
        <div className="mt-8 rounded-md border border-(--line) bg-(--panel) p-6 max-[480px]:p-5">
          <div className="mb-6 flex gap-5 border-b border-(--line)">
            {(["login", "signup"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={`relative pb-3 text-[12px] capitalize ${mode === option ? "text-(--text) after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-(--accent)" : "text-(--muted)"}`}
                onClick={() => {
                  setError("");
                  setMode(option);
                }}
              >
                {option === "login" ? "Log in" : "Sign up"}
              </button>
            ))}
          </div>
          <h1 className="font-display text-[22px] font-semibold">
            {mode === "login" ? "Welcome back" : "Create account"}
          </h1>
          <form className="mt-5 grid gap-4" onSubmit={submit}>
            <label className="grid gap-1.5 text-[10px] text-(--muted)">
              Email
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-9 rounded border border-(--line) bg-(--input) px-2.5 text-[12px] text-(--text) outline-none focus:border-(--accent)"
                placeholder="you@example.com"
              />
            </label>
            <label className="grid gap-1.5 text-[10px] text-(--muted)">
              Password
              <input
                type="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-9 rounded border border-(--line) bg-(--input) px-2.5 text-[12px] text-(--text) outline-none focus:border-(--accent)"
                placeholder="At least 8 characters"
              />
            </label>
            {mode === "signup" && (
              <label className="grid gap-1.5 text-[10px] text-(--muted)">
                Confirm password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="h-9 rounded border border-(--line) bg-(--input) px-2.5 text-[12px] text-(--text) outline-none focus:border-(--accent)"
                />
              </label>
            )}
            {error && (
              <p role="alert" className="text-[10px] text-(--danger)">
                {error}
              </p>
            )}
            <button
              disabled={loading}
              className="mt-1 flex h-9 items-center justify-center gap-2 rounded bg-(--accent) text-[11px] font-semibold text-(--inverse) hover:bg-(--accent-hover) disabled:opacity-60"
            >
              {loading
                ? "Please wait"
                : mode === "login"
                  ? "Log in"
                  : "Create account"}
              <ArrowRight size={14} />
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
