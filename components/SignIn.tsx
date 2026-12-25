"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLive } from "./Live";

/** Shown until the owner has linked the bot to this site. */
function Connect({ unlinked, again }: { unlinked: boolean; again: () => Promise<string> }) {
  const [note, setNote] = useState("");
  const check = async () => {
    setNote("Checking");
    const now = await again();
    setNote(now === "down" ? "The site could not be reached. Try again in a minute." : now === (unlinked ? "unlinked" : "new") ? "Checked. Nothing has changed yet." : "");
  };
  return (
    <>
      <section className="lead">
        <h1>{unlinked ? "Not connected to the bot yet" : "One step left"}</h1>
        <p>
          {unlinked
            ? "The bot runs on its owner’s Mac. It sends its live accounts through a small free database, which still has to be added. The owner does this once:"
            : "The database is there. What is missing is the password, which the owner chooses on the Mac:"}
        </p>
      </section>
      <section className="panel">
        <ol className="todo">
          {unlinked && (
            <>
              <li>In Vercel, open this project, choose Storage, and add Upstash Redis on the free plan. Connect it to this project.</li>
              <li>Under Deployments, redeploy the newest one, so that the site gets the database&rsquo;s keys.</li>
            </>
          )}
          <li>In Vercel, under Storage, open the database, go to the .env.local tab, choose Show secret and then Copy Snippet.</li>
          <li>
            On the Mac, in the bot&rsquo;s folder, run <code>./firm.sh --site</code> and choose a password.
          </li>
          <li>Come back here and sign in with it.</li>
        </ol>
        <button type="button" className="main" onClick={() => void check()}>
          Check again
        </button>
        <p role="status" className="hint">
          {note}
        </p>
      </section>
    </>
  );
}

/** Empties the box when the page is left. Next keeps such a page alive in the background, and the password must not stay in it. */
const forget = (box: HTMLInputElement | null) => () => {
  if (box) box.value = "";
};

export function SignIn() {
  const { state, reload } = useLive();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (state === "unlinked" || state === "new") return <Connect unlinked={state === "unlinked"} again={reload} />;
  if (state === "ok" && !busy) {
    return (
      <section className="lead">
        <h1>You are signed in</h1>
        <p>
          <Link href="/">Go to today</Link>
        </p>
      </section>
    );
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const field = e.currentTarget.elements.namedItem("password") as HTMLInputElement;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/signin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: field.value }), signal: AbortSignal.timeout(20000) });
      if (r.ok) {
        field.value = "";
        await reload();
        router.push("/");
        setBusy(false);
        return;
      }
      setError(((await r.json()) as { error?: string }).error ?? "That did not work. Try again.");
    } catch {
      setError("The site could not be reached. Check the connection and try again.");
    }
    setBusy(false);
    field.select();
  }

  return (
    <>
      <section className="lead">
        <h1>Sign in</h1>
        <p>The live accounts are only for the owner. SEBI, the market regulator, does not let exchanges and brokers share live prices with practice-trading sites, so this one keeps them private.</p>
      </section>
      <form className="panel door-form" onSubmit={(e) => void submit(e)}>
        <input type="text" name="username" autoComplete="username" value="owner" readOnly hidden /> {/* so that password managers save it under a name */}
        <label htmlFor="password">Password</label>
        <input ref={forget} id="password" name="password" type="password" autoComplete="current-password" required aria-describedby="problem" aria-invalid={error ? true : undefined} />
        <p id="problem" role="alert">
          {error || (state === "down" ? "The database is not answering right now. Signing in may not work yet." : "")}
        </p>
        <button type="submit" className="main" disabled={busy}>
          {busy ? "Checking" : "Sign in"}
        </button>
      </form>
    </>
  );
}
