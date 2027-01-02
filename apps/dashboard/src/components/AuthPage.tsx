import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Brand } from "./DashboardHeader";
import { useLogin } from "../services/useLogin";

/** Single-administrator sign-in. The password is checked by the backend; the frontend never holds it. */
export function AuthPage({
  onSubmit,
  notice,
}: {
  onSubmit: () => void;
  notice?: string;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { login, loading } = useLogin();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const response = await login(password);
    if (response.error) {
      setError(response.error);
      return;
    }
    setPassword("");
    onSubmit();
  };

  return (
    <main className="grid min-h-screen place-items-center bg-(--canvas) px-4 py-10 text-(--text)">
      <section className="w-full max-w-97.5">
        <Brand onClick={() => undefined} />
        <div className="mt-8 rounded-md border border-(--line) bg-(--panel) p-6 max-[480px]:p-5">
          <h1 className="font-display text-[22px] font-semibold">
            Welcome back
          </h1>
          <p className="mt-1.5 text-[10px] text-(--muted)">
            Enter the administrator password to open the dashboard.
          </p>
          <form className="mt-5 grid gap-4" onSubmit={submit}>
            <label className="grid gap-1.5 text-[10px] text-(--muted)">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                autoFocus
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-9 rounded border border-(--line) bg-(--input) px-2.5 text-[12px] text-(--text) outline-none focus:border-(--accent)"
              />
            </label>
            {(error || notice) && (
              <p role="alert" className="text-[10px] text-(--danger)">
                {error || notice}
              </p>
            )}
            <button
              disabled={loading || password.length === 0}
              className="mt-1 flex h-9 items-center justify-center gap-2 rounded bg-(--accent) text-[11px] font-semibold text-(--inverse) hover:bg-(--accent-hover) disabled:opacity-60"
            >
              {loading ? "Please wait" : "Log in"}
              <ArrowRight size={14} />
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
