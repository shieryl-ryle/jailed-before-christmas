"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./marks";
import { setSoundOn, soundOn, tick } from "@/lib/sfx";

function subscribe(cb: () => void) {
  window.addEventListener("jbc-sound", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("jbc-sound", cb);
    window.removeEventListener("storage", cb);
  };
}

/** Courtroom sound effects on/off (remembered on this device). */
export function SoundToggle() {
  const on = useSyncExternalStore(subscribe, soundOn, () => true);
  return (
    <button
      type="button"
      className="sound-toggle"
      data-own-sfx
      aria-pressed={on}
      aria-label={on ? "Mute court sound effects" : "Turn on court sound effects"}
      title={on ? "Sound on" : "Sound off"}
      onClick={() => {
        setSoundOn(!on);
        if (!on) tick();
      }}
    >
      <Icon name={on ? "volume" : "mute"} size={18} />
      <span className="sound-label">{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}
