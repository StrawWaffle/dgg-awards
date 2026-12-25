import { useEffect, useState } from "react";
import { bioOf } from "@/lab/RankChatters";
import { useHoverMenu } from "@/lib/useHoverMenu";
import type { Me } from "@/site/Site";

type Profile = {
  name: string;
  url: string;
  photoUrl: string | null;
  tier: string | null;
  team: string | null;
  memberSince: string | null;
  bio: string | null;
  signatureSvg: string | null;
};

/**
 * Who you are, at the right of the header: your destiny.gg picture and name.
 * Hovering (or clicking, on touch) opens a menu: subscriber tier, team,
 * member since, what a nominee's card is missing, admin or reviewer, your destiny.gg profile, updating your card (nominees), the admin page
 * (admins) or the previews (reviewers), and signing out. Signed out, a Sign in button that brings you back to this page.
 */
export function UserMenu({ me }: { me: Me | undefined }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  /** Up for a DGGer vote that's open or still to come: they can bring their card up to date. */
  const [nominee, setNominee] = useState(false);
  const { open, setOpen, box, hover } = useHoverMenu();

  useEffect(() => {
    if (!me) return;
    fetch("/api/me/profile")
      .then((r) => (r.ok ? r.json() : { profile: null }))
      .then((d) => {
        setProfile(d.profile);
        setNominee(!!d.nominee);
      })
      .catch(() => {});
  }, [me]);

  if (me === undefined) return null;
  if (!me) {
    return (
      <a className="cozy-btn primary" href={`/signin?next=${encodeURIComponent(location.pathname + location.search)}`}>
        Sign in
      </a>
    );
  }

  const photo = profile?.photoUrl;
  // What a nominee's card is still missing (StrawWaffle): a number on their name, and what to do in the menu.
  const missing = nominee && profile ? [!bioOf(profile.bio) && "bio", !profile.signatureSvg && "signature"].filter((x): x is string => !!x) : [];

  return (
    <div ref={box} className="relative" {...hover}>
      <button
        type="button"
        className="cozy-btn h-10 gap-2 py-0! pr-3! pl-1!"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Signed in as ${me.name}${missing.length ? `. Your nominee card has no ${missing.join(" or ")}` : ""}`}
      >
        <Avatar photo={photo} name={me.name} size={32} />
        <span className="hidden max-w-36 truncate sm:inline">{me.name}</span>
        {missing.length > 0 && (
          <span
            className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-black tabular-nums"
            style={{ background: "var(--coral)", color: "var(--primary-text)" }}
            aria-hidden
          >
            {missing.length}
          </span>
        )}
      </button>
      {open && (
        <div role="menu" className="cozy-panel absolute top-full right-0 z-40 mt-2 w-64 space-y-3 p-4">
          <div className="flex items-center gap-3">
            <Avatar photo={photo} name={me.name} size={48} />
            <div className="min-w-0">
              <p className="truncate font-black">{me.name}</p>
              {profile?.memberSince && (
                <p className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
                  Member since {profile.memberSince}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {me.admin ? (
              <a className="cozy-chip coral" href="/admin" title="Open the admin page">
                Admin
              </a>
            ) : (
              me.reviewer && (
                <a className="cozy-chip coral" href="/preview" title="Preview the site">
                  Reviewer
                </a>
              )
            )}
            {profile?.tier && <span className="cozy-chip green">{profile.tier}</span>}
            {profile?.team && <span className="cozy-chip">{/^team /i.test(profile.team) ? profile.team : `Team ${profile.team}`}</span>}
          </div>
          {missing.length > 0 && profile && (
            <p className="rounded-xl px-3 py-2 text-sm font-semibold" style={{ background: "var(--highlight)" }}>
              Your nominee card has no {missing.join(" or ")}. Add {missing.length > 1 ? "them" : "one"} on{" "}
              <a className="font-bold underline" href={profile.url} target="_blank" rel="noopener noreferrer">
                your destiny.gg profile
              </a>
              , then update your card below.
            </p>
          )}
          <div className="space-y-0.5 border-t-2 pt-2 text-sm font-bold" style={{ borderColor: "var(--panel-border)" }}>
            {profile?.url && (
              <a role="menuitem" className="cozy-row block rounded-xl px-2 py-1.5" href={profile.url} target="_blank" rel="noopener noreferrer">
                Your destiny.gg profile ↗
              </a>
            )}
            {nominee && <UpdateCard onProfile={setProfile} />}
            {me.admin && (
              <a role="menuitem" className="cozy-row block rounded-xl px-2 py-1.5" href="/admin">
                Admin page
              </a>
            )}
            {!me.admin && me.reviewer && (
              <a role="menuitem" className="cozy-row block rounded-xl px-2 py-1.5" href="/preview">
                Preview the site
              </a>
            )}
            <form method="post" action="/signout">
              <button role="menuitem" type="submit" className="cozy-row block w-full rounded-xl px-2 py-1.5 text-left">
                Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/** For a nominee: pull their destiny.gg profile again now, after changing the bio there, say. */
function UpdateCard({ onProfile }: { onProfile: (p: Profile) => void }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  const update = async () => {
    setState("busy");
    setError("");
    const res = await fetch("/api/me/profile/refresh", { method: "POST" }).catch(() => null);
    if (res?.ok) {
      onProfile((await res.json()).profile);
      setState("done");
      return;
    }
    // Our own answers are plain text; a page of HTML is the server restarting.
    const text = res?.headers.get("content-type")?.startsWith("text/plain") ? await res.text() : "";
    setError(text || "That didn't work. Try again in a moment.");
    setState("idle");
  };
  return (
    <div>
      <button role="menuitem" type="button" className="cozy-row block w-full rounded-xl px-2 py-1.5 text-left" disabled={state === "busy"} onClick={() => void update()}>
        {state === "busy" ? "Updating…" : "Update my nominee card"}
      </button>
      <p className="px-2 text-xs font-semibold" style={{ color: error ? "var(--coral-ink)" : "var(--muted)" }} role="status">
        {error || (state === "done" ? "Updated. Voters see it within 5 minutes." : "Pulls your bio, picture, team and signature from destiny.gg.")}
      </p>
    </div>
  );
}

/** The destiny.gg picture, or the name's first letter. */
function Avatar({ photo, name, size }: { photo: string | null | undefined; name: string; size: number }) {
  return photo ? (
    <img src={photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-black"
      style={{ width: size, height: size, background: "var(--primary)", color: "var(--primary-text)", fontSize: size * 0.45 }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
