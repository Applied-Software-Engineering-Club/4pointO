"use client";
import { useEffect } from "react";
import { useLocalPreference } from "@/components/dashboard/useLocalPreference";
import { applyWallpaper, isWallpaperChoice, wallpaperKey, type WallpaperChoice } from "./daypart";

export function useWallpaperChoice() {
  return useLocalPreference<WallpaperChoice>(wallpaperKey, "auto", isWallpaperChoice);
}

/**
 * A slow-moving sky behind the desktop. The colors live in CSS, keyed by html[data-daypart]; the
 * scenes (Ember, Coast, Paper) each have a layer of their own that fades in over the sky.
 */
export function Wallpaper() {
  const [choice] = useWallpaperChoice();
  useEffect(() => {
    const apply = () => applyWallpaper(choice);
    apply();
    if (choice !== "auto") return;
    const timer = window.setInterval(apply, 60_000);
    return () => window.clearInterval(timer);
  }, [choice]);
  return <div className="wallpaper" aria-hidden="true">
    <i className="wall-blob blob-a" />
    <i className="wall-blob blob-b" />
    <i className="wall-blob blob-c" />
    <i className="wall-stars" />
    <i className="wall-scene scene-ember" />
    <i className="wall-scene scene-coast" />
    <i className="wall-scene scene-paper" />
  </div>;
}
