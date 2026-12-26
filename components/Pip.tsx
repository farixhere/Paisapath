/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";

// PIP, the PaisaPath mascot. Every pose lives in public/pip and is used only through this file.
export type Mood = "neutral" | "happy" | "thinking" | "reminding" | "celebrating";
const SIZES = { sm: 64, md: 104, lg: 176 };

export function Pip({ mood = "neutral", size = "md", still = false }: { mood?: Mood; size?: keyof typeof SIZES; still?: boolean }) {
  return <img className={`pip${still ? " still" : ""}`} src={`/pip/${mood}.webp`} alt="" width={SIZES[size]} height={SIZES[size]} data-mood={mood} draggable={false} />;
}

// PIP with a speech bubble, for greetings and reminders.
export const PipSays = ({ mood, title, children }: { mood: Mood; title?: string; children: ReactNode }) => (
  <div className="buddy"><Pip mood={mood} size="sm" /><p>{title && <b>{title}</b>}{children}</p></div>
);
