import { useEffect, useState } from "react";
import { cloud } from "../lib/cloud";
import { clearEvents } from "../lib/storage";
export default function Auth({ deletion = false }: { deletion?: boolean }) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset" | "password">(
      "signin",
    ),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState("");
  useEffect(() => {
    if (!cloud) return;
    const { data } = cloud.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("password");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(e: { preventDefault(): void }) {
    e.preventDefault();
    if (!cloud) return;
    setBusy(true);
    setMessage("");
    try {
      if (deletion) {
        const {
          data: { user },
        } = await cloud.auth.getUser();
        if (!user) throw new Error("Sign in first, then return to this page.");
        if (confirm !== "DELETE") throw new Error("Type DELETE to confirm.");
        const { error } = await cloud.rpc("delete_own_account");
        if (error) throw error;
        await clearEvents(user.id);
        await cloud.auth.signOut();
        setMessage(
          "Your account and cloud events have been deleted. Guest-device records are separate.",
        );
        return;
      }
      if (mode === "signin") {
        const { error } = await cloud.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        window.location.assign("/app");
      }
      if (mode === "signup") {
        const { error } = await cloud.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${location.origin}/app` },
        });
        if (error) throw error;
        setMessage("Check your email to confirm your account, then sign in.");
      }
      if (mode === "reset") {
        const { error } = await cloud.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}/login`,
        });
        if (error) throw error;
        setMessage(
          "If an account exists, a recovery link will arrive by email.",
        );
      }
      if (mode === "password") {
        const { error } = await cloud.auth.updateUser({ password });
        if (error) throw error;
        setMessage("Password updated. You can open your calendar.");
      }
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="auth-card">
      <span className="eyebrow">YOUR PEOPLE, WHEREVER YOU GO</span>
      <h1>
        {deletion
          ? "Delete your account"
          : mode === "reset"
            ? "Reset your password"
            : mode === "password"
              ? "Choose a new password"
              : "Welcome to your calendar"}
      </h1>
      <p>
        {deletion
          ? "Permanently remove your account and all cloud events, including photos and notes. Export a backup first if you need one."
          : "Keep your celebrations together across devices. Or continue privately on this device."}
      </p>
      {!cloud ? (
        <>
          <div className="preview-box">
            <strong>Device mode is ready</strong>
            <p>
              Cloud accounts are not enabled on this installation yet. You can
              use the full local calendar and export backups without signing in.
            </p>
          </div>
          <a href="/app" className="button">
            Continue on this device
          </a>
        </>
      ) : (
        <form onSubmit={submit}>
          {!deletion && (mode === "signin" || mode === "signup") && (
            <div className="segmented">
              <button
                type="button"
                className={mode === "signin" ? "active" : ""}
                onClick={() => setMode("signin")}
              >
                Sign in
              </button>
              <button
                type="button"
                className={mode === "signup" ? "active" : ""}
                onClick={() => setMode("signup")}
              >
                Create account
              </button>
            </div>
          )}
          {deletion ? (
            <label>
              Type DELETE to confirm
              <input
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="off"
              />
            </label>
          ) : (
            <>
              {mode !== "password" && (
                <label>
                  Email address
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              )}
              {mode !== "reset" && (
                <label>
                  Password
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <button className="button" disabled={busy}>
            {busy
              ? "Please wait…"
              : deletion
                ? "Permanently delete account"
                : mode === "signup"
                  ? "Create account"
                  : mode === "reset"
                    ? "Send recovery link"
                    : mode === "password"
                      ? "Save password"
                      : "Sign in"}
          </button>
          {!deletion && (
            <button
              type="button"
              className="text-button"
              onClick={() => setMode(mode === "reset" ? "signin" : "reset")}
            >
              {mode === "reset" ? "Back to sign in" : "Forgot your password?"}
            </button>
          )}
        </form>
      )}
      {message && (
        <div className="notice" role="status">
          {message}
        </div>
      )}
      <a href="/app" className="text-button">
        Back to your calendar
      </a>
      <p className="field-help">
        Read our <a href="/privacy">Privacy Policy</a> and{" "}
        <a href="/terms">Terms of Use</a>.
      </p>
    </section>
  );
}
