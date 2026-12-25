import { useEffect, useRef, useState } from "react";
import { EnterFullScreenIcon, PauseIcon, PlayIcon, SpeakerLoudIcon, SpeakerOffIcon } from "@radix-ui/react-icons";
import { type LinkType, classifyLink, embedUrl, linkAt, linkLabel } from "@/lib/links";
import { gainOf, music } from "@/lab/music";
import { Sketch } from "@/lab/sketch";

export type Clip = {
  title: string;
  /** Our built clip (or a direct video file). */
  clipUrl: string | null;
  /** Otherwise, the source platform's own player. */
  embedUrl: string | null;
  thumbnailUrl: string | null;
  url: string | null;
  linkType: LinkType | null;
  clipStart: number | null;
};

/**
 * A nominee's clip: the one we built if there is one, else the source played
 * in its platform's embed at the clip's times (YouTube, Twitch, Streamable),
 * else a linked video file. Null when there's nothing to play.
 */
export function nomineeClip(
  o: {
    url?: string | null;
    linkType?: LinkType | null;
    clipUrl?: string | null;
    thumbnailUrl?: string | null;
    clipStart?: number | null;
    clipEnd?: number | null;
  },
  title: string,
): Clip | null {
  const base = {
    title,
    thumbnailUrl: o.thumbnailUrl ?? null,
    url: o.url ?? null,
    linkType: o.linkType ?? null,
    clipStart: o.clipStart ?? null,
  };
  if (o.clipUrl) return { ...base, clipUrl: o.clipUrl, embedUrl: null };
  if (!o.url) return null;
  const type = o.linkType ?? classifyLink(o.url).type;
  if (type === "video-file") {
    // A media fragment plays just the clip's part.
    const part = o.clipStart != null ? `#t=${o.clipStart}${o.clipEnd != null ? `,${o.clipEnd}` : ""}` : "";
    return { ...base, clipUrl: o.url + part, embedUrl: null };
  }
  const embed = embedUrl(o.url, { start: o.clipStart, end: o.clipEnd, parent: location.hostname });
  return embed ? { ...base, clipUrl: null, embedUrl: embed } : null;
}

const clock = (s: number) => {
  if (!Number.isFinite(s)) return "0:00";
  const whole = Math.floor(s);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** How long the controls stay after the pointer stops, while playing. */
const CONTROLS_MS = 2000;

/** The clips' volume (the slider's position, 0 to 1), remembered in this browser. */
const VOLUME_KEY = "lab.clip-volume";
function savedVolume() {
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY) ?? 1);
    return v > 0 && v <= 1 ? v : 1;
  } catch {
    return 1;
  }
}

/**
 * A nominee's clip in a hand-drawn frame: plays once and stops on its last
 * frame (no loop, as the 2025 stream wanted), with the full source linked at
 * the moment it starts. The music fades out while it plays.
 *
 * Its controls are our own, in the lab's look: play, a seek bar, the time,
 * volume and full screen. They show while paused or when the pointer moves.
 * `fill` makes it fill its box's height (the big screen) instead of its width.
 */
export function ClipPlayer(props: { clip: Clip; autoPlay?: boolean; fill?: boolean; onEnded?: () => void }) {
  return props.clip.clipUrl ? <VideoPlayer key={props.clip.clipUrl} {...props} /> : <EmbedPlayer key={props.clip.embedUrl} {...props} />;
}

/** `url` with its autoplay setting turned off ("true" → "false", "1" → "0"). */
function withoutAutoplay(url: string) {
  const u = new URL(url);
  const v = u.searchParams.get("autoplay");
  if (v !== null) u.searchParams.set("autoplay", v === "true" ? "false" : "0");
  return u.toString();
}

/** `url` with `params` added. */
function withParams(url: string, params: Record<string, string>) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
}

/** The title and the link to the full source, under the player. */
function Caption({ clip, fill }: { clip: Clip; fill: boolean }) {
  const type = clip.linkType ?? (clip.url ? classifyLink(clip.url)?.type : null) ?? null;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 text-sm font-bold ${fill ? "cozy-panel px-4 py-1.5" : "px-1"}`}>
      <span>{clip.title}</span>
      {clip.url && type && (
        <a className="underline" href={linkAt(clip.url, clip.clipStart ?? 0)} target="_blank" rel="noopener noreferrer">
          ↗ Full context: {linkLabel(type, clip.clipStart ?? undefined)}
        </a>
      )}
    </div>
  );
}

/**
 * The source's own player, for a clip we haven't built. Its controls are the
 * platform's, so the music stays faded out while it's open. Only YouTube says
 * when it ends (through its player API's messages); Twitch and Streamable
 * embeds stay until they're closed.
 */
function EmbedPlayer({ clip, fill = false, onEnded, autoPlay = true }: { clip: Clip; fill?: boolean; onEnded?: () => void; autoPlay?: boolean }) {
  useEffect(() => {
    music.setDucked(true);
    return () => music.setDucked(false);
  }, []);
  const frame = useRef<HTMLIFrameElement>(null);
  const youtube = /youtube(-nocookie)?\.com\/embed\//.test(clip.embedUrl ?? "");
  // Embeds ask to autoplay in their address; a page that shouldn't start it (the results' Bonus memes) turns that off.
  const base = autoPlay ? clip.embedUrl! : withoutAutoplay(clip.embedUrl!);
  const src = youtube ? withParams(base, { enablejsapi: "1", origin: location.origin }) : base;
  const ended = useRef(onEnded);
  ended.current = onEnded;
  useEffect(() => {
    if (!youtube) return;
    let done = false;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      try {
        const d = JSON.parse(e.data) as { event?: string; info?: number | { playerState?: number } };
        // 0 is "ended", sent as a state change or in the player's regular updates.
        const state = d.event === "onStateChange" ? d.info : d.event === "infoDelivery" && typeof d.info === "object" ? d.info?.playerState : undefined;
        if (state === 0 && !done) {
          done = true;
          ended.current?.();
        }
      } catch {}
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [youtube]);
  // YouTube sends its events once asked to (the player API's "listening").
  const listen = () => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
  return (
    <div className={fill ? "flex h-full flex-col gap-2" : "space-y-2"}>
      <Sketch pad={5} radius={18} strokeWidth={3} boil drawOn className={fill ? "min-h-0 flex-1" : ""}>
        <div className={`overflow-hidden rounded-[16px] bg-black ${fill ? "h-full" : "aspect-video"}`}>
          <iframe
            ref={frame}
            src={src}
            onLoad={listen}
            title={clip.title}
            className="block h-full w-full"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      </Sketch>
      <Caption clip={clip} fill={fill} />
    </div>
  );
}

function VideoPlayer({
  clip,
  autoPlay = true,
  fill = false,
  onEnded,
}: {
  clip: Clip;
  autoPlay?: boolean;
  fill?: boolean;
  onEnded?: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(!autoPlay);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  // The big screen always starts at full volume: what someone set while voting
  // in the same browser mustn't make the show's clips quiet.
  const [volume, setVolume] = useState(() => (fill ? 1 : savedVolume()));
  useEffect(() => {
    video.current!.volume = gainOf(volume);
  }, [volume]);
  // Down to 0 mutes, and keeps the last volume for "Sound on".
  const changeVolume = (x: number) => {
    v().muted = x === 0;
    if (x === 0) return;
    setVolume(x);
    if (fill) return;
    try {
      localStorage.setItem(VOLUME_KEY, String(x));
    } catch {}
  };
  const level = muted ? 0 : volume;
  const [awake, setAwake] = useState(true);
  const sleep = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      music.setDucked(false);
      clearTimeout(sleep.current);
    },
    [],
  );
  const wake = () => {
    setAwake(true);
    clearTimeout(sleep.current);
    sleep.current = setTimeout(() => setAwake(false), CONTROLS_MS);
  };
  const v = () => video.current!;
  const toggle = () => (v().paused || v().ended ? v().play().catch(() => {}) : v().pause());
  const showControls = paused || awake;
  const done = duration ? (time / duration) * 100 : 0;

  return (
    <div className={fill ? "flex h-full flex-col gap-2" : "space-y-2"}>
      <Sketch pad={5} radius={18} strokeWidth={3} boil drawOn className={fill ? "min-h-0 flex-1" : ""}>
        <div ref={frame} className={`group relative overflow-hidden rounded-[16px] bg-black ${fill ? "h-full" : ""}`} onPointerMove={wake}>
          <video
            ref={video}
            className={`block w-full ${fill ? "h-full object-contain" : "aspect-video"}`}
            src={clip.clipUrl!}
            poster={clip.thumbnailUrl ?? undefined}
            autoPlay={autoPlay}
            playsInline
            onClick={toggle}
            onPlay={() => {
              setPaused(false);
              wake();
              music.setDucked(true);
            }}
            onPause={() => {
              setPaused(true);
              music.setDucked(false);
            }}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
            onEnded={() => {
              setPaused(true);
              music.setDucked(false);
              onEnded?.();
            }}
          />
          <div
            className={`lab-video-bar absolute inset-x-3 bottom-3 flex items-center gap-3 px-2 py-1.5 ${showControls ? "" : "pointer-events-none opacity-0"}`}
          >
            <button
              type="button"
              className="cozy-btn round primary h-8 w-8"
              onClick={toggle}
              aria-label={paused ? "Play" : "Pause"}
              title={paused ? "Play" : "Pause"}
            >
              {paused ? <PlayIcon /> : <PauseIcon />}
            </button>
            <input
              type="range"
              className="lab-seek min-w-0 flex-1"
              min={0}
              max={duration || 1}
              step={0.05}
              value={time}
              onChange={(e) => {
                const t = Number(e.currentTarget.value);
                v().currentTime = t;
                setTime(t);
              }}
              style={{ "--done": `${done}%` } as React.CSSProperties}
              aria-label="Seek"
            />
            <span className="hand shrink-0 text-lg font-bold tabular-nums">
              {clock(time)} / {clock(duration)}
            </span>
            <button
              type="button"
              className="cozy-btn round h-8 w-8"
              onClick={() => (v().muted = !v().muted)}
              aria-label={muted ? "Sound on" : "Sound off"}
              title={muted ? "Sound on" : "Sound off"}
            >
              {muted ? <SpeakerOffIcon /> : <SpeakerLoudIcon />}
            </button>
            {/* Phones have their own volume buttons (iPhones ignore a page's), and the bar no room. */}
            <input
              type="range"
              className="lab-seek w-20 shrink-0 max-sm:hidden pointer-coarse:hidden"
              min={0}
              max={1}
              step={0.01}
              value={level}
              onChange={(e) => changeVolume(Number(e.currentTarget.value))}
              style={{ "--done": `${level * 100}%` } as React.CSSProperties}
              aria-label="Volume"
              title={`Volume ${Math.round(level * 100)}%`}
            />
            <button
              type="button"
              className="cozy-btn round h-8 w-8"
              onClick={() => (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen())}
              aria-label="Full screen"
              title="Full screen"
            >
              <EnterFullScreenIcon />
            </button>
          </div>
        </div>
      </Sketch>
      <Caption clip={clip} fill={fill} />
    </div>
  );
}
