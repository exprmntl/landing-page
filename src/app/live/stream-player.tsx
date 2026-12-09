"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Outlier } from "@/components/brand/Outlier";
import { VideoOff } from "lucide-react";
import { Room, RoomEvent, Track } from "livekit-client";
import styles from "./stream.module.css";

type State = "Checking" | "Offline" | "Connecting" | "Live" | "Reconnecting";

export function StreamPlayer() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>("Checking");
  useEffect(() => {
    const video = videoRef.current!;
    let room: Room | undefined;
    let request: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout>, expiry: ReturnType<typeof setTimeout>, handshake: ReturnType<typeof setTimeout>;
    let generation = 0;
    let closed = false;

    function reset() {
      generation++;
      clearTimeout(retry); clearTimeout(expiry); clearTimeout(handshake);
      request?.abort();
      const oldRoom = room;
      room = undefined;
      oldRoom?.removeAllListeners();
      video.pause();
      video.srcObject = null;
      video.hidden = true;
      if (oldRoom) void oldRoom.disconnect();
    }
    function wait(next: State) {
      reset();
      if (closed) return;
      setState(next);
      if (!document.hidden) retry = setTimeout(connect, 5000);
    }
    async function connect() {
      reset();
      if (closed || document.hidden) return;
      const id = generation;
      request = new AbortController();
      try {
        const res = await fetch("/api/stream", { method: "POST", cache: "no-store",
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]) });
        if (!res.ok) throw new Error("Unavailable");
        const ticket = await res.json();
        if (generation !== id) return;
        if (!ticket.live || ticket.expiresAt <= Date.now()) return wait("Offline");
        setState("Connecting");
        expiry = setTimeout(() => wait("Offline"), ticket.expiresAt - Date.now());
        handshake = setTimeout(() => wait("Reconnecting"), 12000);
        const viewer = new Room();
        room = viewer;
        viewer.on(RoomEvent.TrackSubscribed, (track, pub, who) => {
          if (generation !== id || who.identity !== "set-relay-camera" ||
              pub.source !== Track.Source.Camera || track.kind !== Track.Kind.Video) return;
          track.attach(video);
          video.hidden = false;
          void video.play().then(() => {
            if (generation !== id) return;
            clearTimeout(handshake);
            setState("Live");
          }).catch(() => { if (generation === id) wait("Reconnecting"); });
        });
        viewer.on(RoomEvent.TrackUnsubscribed, (_track, _pub, who) => {
          if (who.identity === "set-relay-camera") wait("Offline");
        });
        viewer.on(RoomEvent.TrackMuted, (_pub, who) => {
          if (who.identity === "set-relay-camera") wait("Offline");
        });
        viewer.on(RoomEvent.ParticipantDisconnected, who => {
          if (who.identity === "set-relay-camera") wait("Offline");
        });
        viewer.on(RoomEvent.Disconnected, () => wait("Offline"));
        viewer.on(RoomEvent.Reconnecting, () => wait("Reconnecting"));
        await viewer.connect(ticket.url, ticket.token);
      } catch { if (generation === id) wait("Reconnecting"); }
    }
    const hide = () => { reset(); setState("Checking"); };
    const visibility = () => { if (document.hidden) hide(); else void connect(); };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", visibility);
    void connect();
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", visibility);
      reset();
    };
  }, []);

  return <div className={styles.page}>
    <header className={styles.header}>
      <Link className={styles.brand} href="/" aria-label="Experimental Software home">
        <Outlier /><span>experimental<br />software</span>
      </Link>
      <span className={styles.status} data-live={state === "Live"} role="status">
        {state === "Offline" ? "Off air" : state === "Live" ? "On air" : state}
      </span>
    </header>
    <main className={styles.player}>
      <h1>Live from my glasses.</h1>
      <div className={styles.screen} data-live={state === "Live"}>
        <video ref={videoRef} autoPlay muted playsInline hidden aria-label="Live view from Alexander’s glasses" />
        {state !== "Live" && <div className={styles.placeholder}>
          {state === "Offline" && <VideoOff size={26} strokeWidth={1.3} aria-hidden="true" />}
          <p>{state === "Offline" ? "Alexander is off air."
            : state === "Reconnecting" ? "Reconnecting…" : "Connecting…"}</p>
          {state === "Offline" && <small>Video will appear here when the next broadcast starts.</small>}
        </div>}
      </div>
    </main>
  </div>;
}
