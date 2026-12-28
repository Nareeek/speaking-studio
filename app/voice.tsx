"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Mic, Square, Upload, Volume2, X } from "lucide-react";

import clips from "@/lib/legacy-audio.json";
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<RecognitionResult>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export function Speak({
  text,
  label = "Listen",
}: {
  text: string;
  label?: string;
}) {
  const clip = (clips as Record<string, string>)[text];
  if (clip)
    return (
      <details>
        <summary style={{ cursor: "pointer" }}>{label}</summary>
        <audio
          controls
          preload="none"
          style={{ maxWidth: "100%", width: 210 }}
          src={clip}
        />
      </details>
    );
  return (
    <button
      type="button"
      className="plain audio-link"
      onClick={() => {
        if (!("speechSynthesis" in window)) return;
        const speech = new SpeechSynthesisUtterance(text);
        speech.lang = "en-US";
        speech.rate = 0.88;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(speech);
      }}
    >
      <Volume2 size={16} /> {label}
    </button>
  );
}

export function Voice({
  onDictate,
  audio,
  onAudio,
  video = false,
}: {
  video?: boolean;
  onDictate: (text: string) => void;
  audio: Blob | null;
  onAudio: (blob: Blob | null, duration?: number) => void;
}) {
  const [mode, setMode] = useState<"record" | "dictate" | null>(null);
  const [status, setStatus] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [audioUrl, setAudioUrl] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const live = useRef(false);
  const requested = useRef(false);
  const startTime = useRef(0);
  const upload = useRef<HTMLInputElement>(null);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((track) => track.stop());
      recognition.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (mode !== "record") return;
    const timer = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startTime.current) / 1000);
      setElapsed(seconds);
      if (seconds >= 180 && recorder.current?.state === "recording")
        recorder.current.stop();
    }, 250);
    return () => clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    if (!audio) {
      setAudioUrl("");
      return;
    }
    const url = URL.createObjectURL(audio);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audio]);

  async function record() {
    if (mode === "record") {
      if (recorder.current?.state === "recording") recorder.current.stop();
      return;
    }
    if (requested.current) return;
    requested.current = true;
    setStatus("");
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined"
      )
        throw new Error("unavailable");
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!live.current) {
        input.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = input;
      const capture = new MediaRecorder(input);
      recorder.current = capture;
      const chunks: Blob[] = [];
      capture.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      capture.onstop = () => {
        input.getTracks().forEach((track) => track.stop());
        if (!live.current) return;
        const blob = new Blob(chunks, { type: capture.mimeType });
        const length = Math.min(
          180,
          Math.round((Date.now() - startTime.current) / 1000),
        );
        if (blob.size > 16_000_000)
          setStatus("Recording is larger than 16 MB. Try a shorter take.");
        else if (blob.size) onAudio(blob, length);
        setMode(null);
      };
      capture.start();
      startTime.current = Date.now();
      setElapsed(0);
      setMode("record");
    } catch {
      stream.current?.getTracks().forEach((track) => track.stop());
      if (live.current)
        setStatus(
          "Microphone access is unavailable. You can attach audio or type what you said.",
        );
    } finally {
      requested.current = false;
    }
  }

  function dictate() {
    if (mode === "dictate") {
      recognition.current?.stop();
      return;
    }
    const browser = window as Window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {
      setStatus(
        "Dictation is unavailable in this browser. Type your transcript after speaking.",
      );
      return;
    }
    setStatus("");
    const instance = new Engine();
    recognition.current = instance;
    instance.lang = "en-US";
    instance.continuous = true;
    instance.interimResults = false;
    instance.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal)
          onDictate(event.results[i][0].transcript.trim());
      }
    };
    instance.onend = () => {
      if (live.current) setMode(null);
    };
    instance.onerror = () => {
      if (live.current)
        setStatus(
          "Dictation could not continue. Check microphone access or type your transcript.",
        );
    };
    try {
      instance.start();
      setMode("dictate");
    } catch {
      setStatus("Dictation could not start.");
    }
  }

  return (
    <div className="voice">
      <div className="toolbar">
        <button
          className="button secondary small"
          type="button"
          onClick={record}
          disabled={mode === "dictate"}
        >
          {mode === "record" ? <Square size={16} /> : <Mic size={16} />}{" "}
          {mode === "record" ? `Stop recording · ${elapsed}s` : "Record audio"}
        </button>
        <button
          className="button secondary small"
          type="button"
          onClick={dictate}
          disabled={mode === "record"}
        >
          <AudioLines size={17} />{" "}
          {mode === "dictate" ? "Stop dictation" : "Dictate"}
        </button>
        <button
          className="plain audio-link"
          type="button"
          onClick={() => upload.current?.click()}
          disabled={mode !== null}
        >
          <Upload size={16} />{" "}
          {video ? "Attach audio or video" : "Attach audio"}
        </button>
        <input
          ref={upload}
          type="file"
          accept={video ? "audio/*,video/mp4,video/webm,.m4a,.ogg" : "audio/*"}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file && file.size > 16_000_000)
              setStatus("Choose an audio file smaller than 16 MB.");
            else if (file) {
              onAudio(file);
              setStatus("");
            }
            event.target.value = "";
          }}
        />
      </div>
      {audioUrl && (
        <div className="audio-row">
          {audio?.type.startsWith("video") ? (
            <video controls style={{ maxWidth: "100%" }} src={audioUrl} />
          ) : (
            <audio
              aria-label="Preview recording"
              src={audioUrl}
              controls
              preload="metadata"
            />
          )}
          <button
            type="button"
            className="icon-button"
            aria-label="Remove audio"
            onClick={() => onAudio(null)}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {status && (
        <p className="fine" role="status">
          {status}
        </p>
      )}
    </div>
  );
}

export function Timer({ prep, duration }: { prep: number; duration: number }) {
  const [phase, setPhase] = useState<"ready" | "prepare" | "speak" | "done">(
    "ready",
  );
  const [left, setLeft] = useState(prep);
  const deadline = useRef(0);
  useEffect(() => {
    if (phase !== "prepare" && phase !== "speak") return;
    const tick = () => {
      const seconds = Math.max(
        0,
        Math.ceil((deadline.current - Date.now()) / 1000),
      );
      setLeft(seconds);
      if (seconds > 0) return;
      if (phase === "prepare") {
        deadline.current = Date.now() + duration * 1000;
        setLeft(duration);
        setPhase("speak");
      } else setPhase("done");
    };
    const interval = window.setInterval(tick, 200);
    return () => clearInterval(interval);
  }, [duration, phase]);
  return (
    <div className="timer-box">
      <span>
        {phase === "ready"
          ? `${prep}s prep · ${duration}s speaking`
          : phase === "done"
            ? "Time’s up"
            : phase === "prepare"
              ? "Prepare"
              : "Speak now"}
      </span>
      {phase !== "ready" && (
        <strong aria-label={`${left} seconds`}>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </strong>
      )}
      <button
        className="button secondary small"
        onClick={() => {
          if (phase === "speak" || phase === "prepare") {
            setPhase("ready");
            setLeft(prep);
            return;
          }
          deadline.current = Date.now() + prep * 1000;
          setLeft(prep);
          setPhase("prepare");
        }}
      >
        {phase === "ready" || phase === "done" ? "Start timer" : "Reset"}
      </button>
    </div>
  );
}

export function ReadBack({
  example,
  transcript,
  busy,
  onCheck,
}: {
  example: string;
  transcript?: string;
  busy: boolean;
  onCheck: (text: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("");
  const engine = useRef<Recognition | null>(null);
  const checkHandler = useRef(onCheck);
  checkHandler.current = onCheck;

  useEffect(
    () => () => {
      if (!engine.current) return;
      engine.current.onend = null;
      engine.current.onerror = null;
      engine.current.onresult = null;
      engine.current.abort();
    },
    [],
  );

  function check() {
    if (listening) {
      engine.current?.stop();
      return;
    }
    const browser = window as Window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine) {
      setStatus(
        "Read-aloud checks require a browser with speech recognition. You can still use the model audio.",
      );
      return;
    }
    const instance = new Engine();
    engine.current = instance;
    instance.lang = "en-US";
    instance.continuous = false;
    instance.interimResults = false;
    instance.onresult = (event) => {
      const result = event.results[event.resultIndex]?.[0].transcript;
      if (result?.trim()) checkHandler.current(result.trim().slice(0, 500));
    };
    instance.onend = () => setListening(false);
    instance.onerror = () =>
      setStatus(
        "The browser could not recognize your speech. Check microphone access and try again.",
      );
    try {
      instance.start();
      setStatus("");
      setListening(true);
    } catch {
      setStatus("The read-aloud check could not start.");
    }
  }

  const words = (value: string) =>
    value.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
  const expected = words(example);
  const heard = words(transcript ?? "");
  const mismatch = expected.findIndex((word, index) => word !== heard[index]);
  const clear = mismatch === -1 && expected.length === heard.length;

  return (
    <details className="tutor readback">
      <summary>
        Check your read-aloud{" "}
        <span className="fine">Browser speech recognition</span>
      </summary>
      <p>
        Read aloud. <q>{example}</q>
      </p>
      <div className="toolbar">
        <Speak text={example} />
        <button
          type="button"
          className="button secondary small"
          onClick={check}
          disabled={busy}
        >
          <Mic size={16} /> {listening ? "Stop listening" : "Read aloud"}
        </button>
      </div>
      {status && (
        <p className="fine" role="status">
          {status}
        </p>
      )}
      {transcript && (
        <div className="note" aria-live="polite">
          <strong>
            {clear
              ? "All reference words were recognized"
              : "Try the line again"}
          </strong>
          <p>
            The browser heard <q>{transcript}</q>.
          </p>
          {!clear && mismatch !== -1 && (
            <p>
              Replay the example and slow down around{" "}
              <q>{expected[mismatch]}</q>.
            </p>
          )}
          <p className="fine">
            Recognition also depends on microphone quality and background noise.
            Use the model audio to check stress and rhythm.
          </p>
        </div>
      )}
    </details>
  );
}
