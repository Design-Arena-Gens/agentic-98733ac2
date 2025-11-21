/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PromptBlueprint } from "@/lib/prompt";

type Mode = "image" | "video";

interface AssetState {
  type: Mode;
  mimeType: string;
  blob: Blob;
  filename: string;
  width: number;
  height: number;
  durationSeconds: number;
  byteLength: number;
}

interface GenerationResult {
  blueprint: PromptBlueprint;
  asset: AssetState;
  generatedAt: number;
  renderMs: number;
}

const BYTES_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "unit",
  unit: "byte",
  unitDisplay: "narrow",
  notation: "compact",
});

const DURATION_FORMATTER = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const DEFAULT_COMMAND =
  "Launch a cinematic teaser that showcases a modular smart home system adapting to different lifestyles.";

const IDEA_SPARKS = [
  "Design a looping ambient scene for a mindful productivity app.",
  "Craft a kinetic typography opener for a sustainability report.",
  "Showcase a hero product reveal with hyperreal reflections.",
  "Compose a dreamy visual narrative for a boutique travel experience.",
];

const VIDEO_DURATION_MS = 8_000;
const IMAGE_SIZE = 1_024;

function pickSupportedMimeType(): string | null {
  if (typeof window === "undefined" || typeof window.MediaRecorder === "undefined") {
    return null;
  }

  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ];

  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }

  return null;
}

function useDownloadUrl(asset: AssetState | undefined) {
  const objectUrl = useMemo(() => {
    if (!asset) {
      return null;
    }
    return URL.createObjectURL(asset.blob);
  }, [asset]);

  useEffect(() => {
    if (!objectUrl) {
      return;
    }
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  return objectUrl;
}

export default function Home() {
  const [command, setCommand] = useState(DEFAULT_COMMAND);
  const [mode, setMode] = useState<Mode>("video");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const downloadUrl = useDownloadUrl(result?.asset);

  const promptPreview = useMemo(
    () => result?.blueprint.improvedPrompt ?? "",
    [result?.blueprint.improvedPrompt],
  );

  const createAsset = useCallback(async (blueprint: PromptBlueprint, targetMode: Mode) => {
    if (typeof document === "undefined") {
      throw new Error("Rendering is only available in the browser.");
    }

    let canvas = canvasRef.current;
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvasRef.current = canvas;
    }

    if (targetMode === "image") {
      return renderImageAsset(canvas, blueprint);
    }

    return renderVideoAsset(canvas, blueprint);
  }, []);

  async function handleGenerate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!command.trim() || pending) {
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ command, mode }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.message ?? "Generation failed. Please try again.");
      }

      const payload = (await response.json()) as {
        blueprint: PromptBlueprint;
      };

      const renderStart = performance.now();
      const asset = await createAsset(payload.blueprint, mode);
      const renderMs = performance.now() - renderStart;

      setResult({
        blueprint: payload.blueprint,
        asset,
        generatedAt: Date.now(),
        renderMs,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
      setResult(null);
    } finally {
      setPending(false);
    }
  }

  const sizeLabel = result ? BYTES_FORMATTER.format(result.asset.byteLength) : undefined;

  const durationLabel =
    result && result.asset.durationSeconds
      ? `${DURATION_FORMATTER.format(result.asset.durationSeconds)} sec`
      : undefined;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <main className="mx-auto flex max-w-6xl flex-col gap-16 px-6 pb-24 pt-20 sm:px-8 lg:px-12">
        <section className="flex flex-col gap-6">
          <span className="inline-flex max-w-fit items-center gap-2 rounded-full border border-slate-700/70 bg-slate-900/90 px-4 py-1 text-xs font-semibold uppercase tracking-wide text-slate-200/80 shadow-sm shadow-cyan-500/10">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Agentic Prompt Builder
          </span>
          <h1 className="text-4xl font-semibold leading-tight text-slate-50 sm:text-5xl">
            Turn raw creative commands into download-ready prompt blueprints.
          </h1>
          <p className="max-w-3xl text-lg text-slate-300/90 sm:text-xl">
            Paste any idea. We elevate the narrative and instantly stage downloadable image or video assets that capture
            the mood, storytelling beats, and camera direction your team needs.
          </p>
        </section>
        <section className="grid gap-8 lg:grid-cols-[1.1fr,0.9fr] lg:items-start">
          <form
            onSubmit={handleGenerate}
            className="flex flex-col gap-6 rounded-3xl border border-slate-800/80 bg-slate-900/80 p-6 shadow-xl shadow-slate-950/60 sm:p-8"
          >
            <div className="flex flex-col gap-2">
              <label htmlFor="command" className="text-sm font-medium uppercase tracking-wide text-slate-400">
                Command
              </label>
              <textarea
                id="command"
                name="command"
                rows={5}
                value={command}
                onChange={(event) => setCommand(event.target.value)}
                placeholder="Describe the experience, tone, or story you want to capture…"
                className="w-full rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-base text-slate-100 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              {IDEA_SPARKS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setCommand(idea)}
                  className="rounded-full border border-slate-700/80 bg-slate-900/70 px-4 py-2 text-sm text-slate-300 transition hover:border-cyan-500/60 hover:text-cyan-200"
                >
                  {idea}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3">
              <span className="text-sm font-medium uppercase tracking-wide text-slate-400">Asset Mode</span>
              <div className="grid grid-cols-2 gap-3">
                {(["video", "image"] as const).map((value) => {
                  const isActive = mode === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMode(value)}
                      className={[
                        "rounded-2xl border px-3 py-4 text-left transition",
                        isActive
                          ? "border-cyan-400/80 bg-cyan-500/10 text-cyan-100 shadow-md shadow-cyan-500/20"
                          : "border-slate-800/80 bg-slate-950/50 text-slate-300 hover:border-slate-600/80",
                      ].join(" ")}
                    >
                      <span className="text-sm font-semibold uppercase tracking-wide">
                        {value === "video" ? "Cinematic Loop" : "Concept Image"}
                      </span>
                      <p className="mt-1 text-sm text-slate-400">
                        {value === "video"
                          ? "Animated WebM loop captured from live motion."
                          : "High-resolution PNG storyboard plate."}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {error ? (
                <div className="rounded-2xl border border-rose-500/60 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                  {error}
                </div>
              ) : null}
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-cyan-500 px-6 py-3 text-base font-semibold text-slate-950 transition hover:bg-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-300 disabled:cursor-wait disabled:bg-cyan-500/60"
              >
                {pending ? (
                  <>
                    <span className="h-2 w-2 animate-ping rounded-full bg-slate-900" />
                    Generating
                  </>
                ) : (
                  <>Generate Downloadable Asset</>
                )}
              </button>
            </div>
          </form>

          <aside className="flex flex-col gap-6 rounded-3xl border border-slate-800/70 bg-slate-900/80 p-6 shadow-lg shadow-slate-950/70 sm:p-8">
            {result ? (
              <>
                <header className="flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-200">
                      <>Ready</>
                    </span>
                    <span className="text-xs text-slate-400">
                      {new Date(result.generatedAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <h2 className="text-2xl font-semibold text-slate-50">Blueprint Output</h2>
                  <p className="text-sm text-slate-300">
                    Download the asset and use the prompt details to iterate in your favorite creative tools.
                  </p>
                  <span className="text-xs text-slate-500">
                    Rendered in {Math.round(result.renderMs)} ms on this device.
                  </span>
                </header>

                {downloadUrl ? (
                  <div className="overflow-hidden rounded-2xl border border-slate-800/70 bg-slate-950/80">
                    {result.asset.type === "image" ? (
                      <img src={downloadUrl} alt="Generated concept board" className="w-full" />
                    ) : (
                      <video src={downloadUrl} controls playsInline loop className="h-full w-full" />
                    )}
                  </div>
                ) : null}

                <div className="grid gap-4 rounded-2xl border border-slate-800/70 bg-slate-950/80 p-4 text-sm text-slate-300">
                  <DetailRow label="File">{result.asset.filename}</DetailRow>
                  <DetailRow label="Type">{result.asset.mimeType}</DetailRow>
                  {sizeLabel ? <DetailRow label="Size">{sizeLabel}</DetailRow> : null}
                  {durationLabel ? <DetailRow label="Duration">{durationLabel}</DetailRow> : null}
                  <DetailRow label="Resolution">
                    {result.asset.width} × {result.asset.height}
                  </DetailRow>
                </div>

                <div className="flex flex-col gap-4 rounded-2xl border border-slate-800/70 bg-slate-950/80 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                      Enhanced Prompt
                    </h3>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(promptPreview)}
                      className="rounded-full border border-slate-700/80 px-3 py-1 text-xs uppercase tracking-wide text-slate-300 transition hover:border-cyan-400/70 hover:text-cyan-200"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="text-base leading-relaxed text-slate-200">{promptPreview}</p>
                </div>

                <div className="rounded-2xl border border-slate-800/70 bg-slate-950/80 p-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                    Storyboard Beats
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {result.blueprint.storyboard.map((beat) => (
                      <li key={beat} className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3">
                        {beat}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid gap-3 text-sm text-slate-300">
                  <InfoTag label="Mood">{result.blueprint.mood}</InfoTag>
                  <InfoTag label="Style">{result.blueprint.style}</InfoTag>
                  <InfoTag label="Camera">{result.blueprint.cameraDirection}</InfoTag>
                  <InfoTag label="Audience">{result.blueprint.targetAudience}</InfoTag>
                  <InfoTag label="CTA">{result.blueprint.callToAction}</InfoTag>
                </div>

                {downloadUrl ? (
                  <a
                    href={downloadUrl}
                    download={result.asset.filename}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-cyan-400/80 bg-cyan-500/20 px-5 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/30"
                  >
                    Download {result.asset.type === "video" ? "Video" : "Image"}
                  </a>
                ) : null}
              </>
            ) : (
              <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-slate-700/70 bg-slate-950/40 p-6 text-center">
                <span className="rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1 text-xs uppercase tracking-wide text-slate-300">
                  Waiting for your command
                </span>
                <p className="text-base text-slate-400">
                  Generate to reveal story-driven prompts, cinematic specs, and downloadable assets tailored to your
                  idea.
                </p>
              </div>
            )}
          </aside>
        </section>
      </main>
      <canvas ref={canvasRef} className="pointer-events-none absolute h-0 w-0 opacity-0" />
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <span className="text-sm text-slate-200">{children}</span>
    </div>
  );
}

function InfoTag({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/60 px-3 py-2 text-slate-300">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <span className="text-sm text-slate-100">{children}</span>
    </div>
  );
}

async function renderImageAsset(canvas: HTMLCanvasElement, blueprint: PromptBlueprint): Promise<AssetState> {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas rendering context is unavailable.");
  }

  const width = IMAGE_SIZE;
  const height = IMAGE_SIZE;
  canvas.width = width;
  canvas.height = height;

  drawBlueprintFrame(ctx, blueprint, width, height, 0.35);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => {
      if (value) {
        resolve(value);
      } else {
        reject(new Error("Unable to export canvas as an image."));
      }
    }, "image/png");
  });

  return {
    type: "image",
    mimeType: "image/png",
    blob,
    filename: "prompt-blueprint.png",
    width,
    height,
    durationSeconds: 0,
    byteLength: blob.size,
  };
}

async function renderVideoAsset(canvas: HTMLCanvasElement, blueprint: PromptBlueprint): Promise<AssetState> {
  const mimeType = pickSupportedMimeType();
  if (!mimeType) {
    throw new Error("MediaRecorder is not supported in this browser.");
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas rendering context is unavailable.");
  }

  const width = 1280;
  const height = 720;
  canvas.width = width;
  canvas.height = height;

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: BlobPart[] = [];

  const resultPromise = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = (event) => {
      reject(event.error ?? new Error("Unable to record video frames."));
    };
  });

  recorder.start(200);
  const start = performance.now();

  const animate = (now: number) => {
    const progress = Math.min((now - start) / VIDEO_DURATION_MS, 1);
    drawBlueprintFrame(ctx, blueprint, width, height, progress);
    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      setTimeout(() => recorder.stop(), 100);
    }
  };

  requestAnimationFrame(animate);

  const blob = await resultPromise;
  stream.getTracks().forEach((track) => track.stop());

  return {
    type: "video",
    mimeType,
    blob,
    filename: "prompt-blueprint.webm",
    width,
    height,
    durationSeconds: Math.round(VIDEO_DURATION_MS / 1000),
    byteLength: blob.size,
  };
}

function drawBlueprintFrame(
  ctx: CanvasRenderingContext2D,
  blueprint: PromptBlueprint,
  width: number,
  height: number,
  phase: number,
) {
  const palette = normalizePalette(blueprint.palette);
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  const stops = palette.length;
  palette.forEach((color, index) => {
    gradient.addColorStop(index / Math.max(stops - 1, 1), color);
  });
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const overlayShiftX = Math.sin(phase * Math.PI * 2) * width * 0.08;
  const overlayShiftY = Math.cos((phase + 0.25) * Math.PI * 2) * height * 0.06;

  ctx.fillStyle = toRgba(mixColor(palette[0], "#ffffff", 0.55), 0.23);
  ctx.beginPath();
  ctx.ellipse(
    width * 0.7 + overlayShiftX,
    height * 0.28 + overlayShiftY,
    width * 0.38,
    height * 0.34,
    Math.PI / 8,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.fillStyle = toRgba(mixColor(palette[1] ?? palette[0], "#000000", 0.4), 0.18);
  ctx.beginPath();
  ctx.ellipse(
    width * 0.25 - overlayShiftX / 2,
    height * 0.78 - overlayShiftY / 2,
    width * 0.42,
    height * 0.3,
    -Math.PI / 5,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  const padding = width * 0.08;
  let cursorY = padding;

  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  ctx.font = `700 ${Math.floor(width * 0.06)}px "Geist", "Inter", sans-serif`;
  cursorY = drawParagraph(ctx, blueprint.summary, padding, cursorY, width - padding * 2, Math.floor(width * 0.07));

  cursorY += width * 0.02;
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.font = `600 ${Math.floor(width * 0.03)}px "Geist", "Inter", sans-serif`;
  ctx.fillText(`Mood · ${capitalize(blueprint.mood)}    Style · ${capitalize(blueprint.style)}`, padding, cursorY);
  cursorY += width * 0.045;
  ctx.fillText(`Camera · ${capitalize(blueprint.cameraDirection)}`, padding, cursorY);
  cursorY += width * 0.05;

  ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
  ctx.font = `600 ${Math.floor(width * 0.03)}px "Geist", "Inter", sans-serif`;
  ctx.fillText("Storyboard Focus", padding, cursorY);
  cursorY += width * 0.035;

  ctx.font = `500 ${Math.floor(width * 0.028)}px "Geist", "Inter", sans-serif`;
  const storyboardHeight = Math.floor(width * 0.04);
  blueprint.storyboard.slice(0, 4).forEach((beat) => {
    cursorY = drawParagraph(
      ctx,
      `• ${beat}`,
      padding,
      cursorY,
      width - padding * 2,
      storyboardHeight,
    );
  });

  cursorY += width * 0.02;
  ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
  ctx.font = `600 ${Math.floor(width * 0.026)}px "Geist", "Inter", sans-serif`;
  ctx.fillText(`Audience · ${capitalize(blueprint.targetAudience)}`, padding, cursorY);
  cursorY += width * 0.035;
  ctx.fillText(`CTA · ${blueprint.callToAction}`, padding, cursorY);

  const promptBoxTop = height - width * 0.22;
  const promptBoxHeight = width * 0.18;
  ctx.fillStyle = toRgba("#ffffff", 0.82);
  ctx.fillRect(padding * 0.7, promptBoxTop, width - padding * 1.4, promptBoxHeight);
  ctx.strokeStyle = toRgba("#0f172a", 0.08);
  ctx.lineWidth = 2;
  ctx.strokeRect(padding * 0.7, promptBoxTop, width - padding * 1.4, promptBoxHeight);

  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.font = `600 ${Math.floor(width * 0.028)}px "Geist", "Inter", sans-serif`;
  drawParagraph(
    ctx,
    blueprint.improvedPrompt,
    padding,
    promptBoxTop + width * 0.03,
    width - padding * 2,
    Math.floor(width * 0.038),
  );

  ctx.restore();
}

function drawParagraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  let line = "";
  let cursorY = y;

  words.forEach((word) => {
    const testLine = `${line}${word} `;
    const { width } = ctx.measureText(testLine);
    if (width > maxWidth && line !== "") {
      ctx.fillText(line.trim(), x, cursorY);
      line = `${word} `;
      cursorY += lineHeight;
    } else {
      line = testLine;
    }
  });

  if (line.trim()) {
    ctx.fillText(line.trim(), x, cursorY);
    cursorY += lineHeight;
  }

  return cursorY;
}

function normalizePalette(palette: string[]): string[] {
  if (palette.length >= 3) {
    return palette;
  }
  const base = palette[0] ?? "#0f172a";
  const secondary = palette[1] ?? mixColor(base, "#ffffff", 0.45);
  const accent = mixColor(base, "#22d3ee", 0.4);
  return [base, secondary, accent];
}

function mixColor(hex: string, mixWith: string, ratio: number) {
  const base = hexToRgb(hex);
  const target = hexToRgb(mixWith);
  return rgbToHex({
    r: Math.round(base.r + (target.r - base.r) * ratio),
    g: Math.round(base.g + (target.g - base.g) * ratio),
    b: Math.round(base.b + (target.b - base.b) * ratio),
  });
}

function hexToRgb(hex: string) {
  const normalized = hex.replace("#", "");
  const value = normalized.length === 3 ? normalized.split("").map((c) => c + c).join("") : normalized;
  const int = parseInt(value, 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
}

function rgbToHex({ r, g, b }: { r: number; g: number; b: number }) {
  return `#${[r, g, b]
    .map((value) => {
      const clamped = Math.max(0, Math.min(255, value));
      return clamped.toString(16).padStart(2, "0");
    })
    .join("")}`;
}

function toRgba(hex: string, alpha: number) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
