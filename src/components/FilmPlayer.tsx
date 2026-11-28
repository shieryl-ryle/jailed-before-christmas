"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./marks";

const fmt = (s: number) => `0:${String(Math.floor(Math.max(0, s))).padStart(2, "0")}`;

/** 9:16 player with large touch targets; captions are burned in, the VTT track is for screen readers / CC. */
export function FilmPlayer({ src, poster, captions, title, autoPlay = false }: { src: string; poster?: string; captions?: string; title: string; autoPlay?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cc, setCc] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(10);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const track = v.textTracks?.[0];
    if (track) track.mode = cc ? "showing" : "hidden";
  }, [cc]);

  const toggle = async () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      if (v.ended) v.currentTime = 0;
      try {
        await v.play();
      } catch {
        v.muted = true;
        setMuted(true);
        await v.play().catch(() => {});
      }
    } else v.pause();
  };

  return (
    <div className="player" ref={wrap}>
      <video
        ref={ref}
        src={src}
        poster={poster}
        playsInline
        preload="metadata"
        autoPlay={autoPlay}
        muted={muted}
        aria-label={title}
        onPlay={() => { setPlaying(true); setEnded(false); }}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setEnded(true); }}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 10)}
        onClick={toggle}
      >
        {captions && <track kind="captions" src={captions} srcLang="en" label="English" />}
      </video>
      {!playing && (
        <button className="bigplay" type="button" onClick={toggle} aria-label={ended ? "Replay the trial" : "Play the trial"}>
          <span>{ended ? <Icon name="replay" size={30} /> : <Icon name="play" size={30} />}</span>
        </button>
      )}
      <div className="controls">
        <input
          className="scrub"
          type="range"
          min={0}
          max={dur}
          step={0.05}
          value={t}
          aria-label="Seek"
          onChange={(e) => {
            if (ref.current) ref.current.currentTime = Number(e.target.value);
          }}
          style={{ background: `linear-gradient(90deg, #fff ${(t / dur) * 100}%, rgba(255,255,255,.35) 0)` }}
        />
        <div className="row between">
          <div className="row" style={{ gap: 6 }}>
            <button type="button" onClick={toggle} aria-label={playing ? "Pause" : ended ? "Replay" : "Play"}>
              <Icon name={playing ? "pause" : ended ? "replay" : "play"} size={18} />
            </button>
            <span className="time" aria-hidden="true">{fmt(t)} / {fmt(dur)}</span>
          </div>
          <div className="row" style={{ gap: 4 }}>
            <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Mute"} aria-pressed={muted}>
              <Icon name={muted ? "mute" : "volume"} size={20} />
            </button>
            {captions && (
              <button type="button" onClick={() => setCc((x) => !x)} aria-label="Closed captions" aria-pressed={cc}>
                <Icon name="cc" size={20} />
              </button>
            )}
            <button
              type="button"
              aria-label="Full screen"
              onClick={() => {
                const v = ref.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
                if (wrap.current?.requestFullscreen) void wrap.current.requestFullscreen().catch(() => v?.webkitEnterFullscreen?.());
                else v?.webkitEnterFullscreen?.();
              }}
            >
              <Icon name="expand" size={19} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
