"use client";

import { useState } from "react";
import { FilmPlayer } from "@/components/FilmPlayer";
import { Icon } from "@/components/marks";

/** Poster tile that becomes the player on tap (keeps first paint light for TikTok visitors). */
export function CaseFilm({ no, name, ready }: { no: string; name: string; ready: boolean }) {
  const [open, setOpen] = useState(false);
  if (open && ready) {
    return (
      <div style={{ position: "absolute", inset: 0 }}>
        <FilmPlayer src={`/api/public/${no}/preview`} poster={`/api/public/${no}/poster`} captions={`/api/public/${no}/captions.vtt`} title={`Trial film: Santa v. ${name}`} autoPlay />
      </div>
    );
  }
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/public/${no}/still`} alt={`Still from ${name}'s trial film`} />
      {ready ? (
        <button className="playbtn" type="button" onClick={() => setOpen(true)} aria-label={`Play ${name}'s 10-second trial`}>
          <span><Icon name="play" size={26} /></span>
        </button>
      ) : null}
      <span className="dur">{ready ? "0:10 TRIAL" : "FILM RENDERING"}</span>
    </>
  );
}
