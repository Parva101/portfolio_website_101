import { useEffect } from "react";
import type { Span } from "../trace.ts";

export type Trace3DProps = {
  progress: { current: number };
  labels: { current: (HTMLElement | null)[] };
  labelled: Span[];
  onSpan: (id: string) => void;
  reducedMotion: boolean;
  onReady: () => void;
  onFail: () => void;
};

// Placeholder until the scene lands: fall back to the poster.
export default function Trace3D({ onFail }: Trace3DProps) {
  useEffect(() => onFail(), [onFail]);
  return null;
}
