"use client";
import { useState } from "react";
import { DEFAULT_REMINDER, PLACEHOLDERS, fillReminder, smsLink, whatsappLink, whatsappNumber } from "../lib/nudge";
import { canPickContact, pickContact } from "../lib/contacts";
import { shareText } from "../lib/files";
import { money } from "../lib/data";
import { Field, Icon, Sheet, useApp } from "./ui";

// Button that fills a name and number from the phone's contact list. Hidden where that isn't possible.
export function ContactButton({ onPick }: { onPick: (name: string, phone: string) => void }) {
  const { toast } = useApp();
  if (!canPickContact()) return null;
  return (
    <button type="button" className="btn outline with-icon" onClick={() => pickContact().then((c) => { if (c.name || c.phone) onPick(c.name ?? "", c.phone ?? ""); }).catch(() => toast("Couldn’t open contacts"))}>
      <Icon name="contact" />Choose from contacts
    </button>
  );
}

// Edits the message that every new reminder starts from.
export function ReminderEditor({ onClose }: { onClose: () => void }) {
  const { data, update, toast } = useApp();
  const [text, setText] = useState(data.settings.reminder ?? DEFAULT_REMINDER);
  const save = (reminder: string) => {
    const next = { ...data.settings, reminder: reminder.trim() === DEFAULT_REMINDER ? undefined : reminder.trim() || undefined };
    if (update({ settings: next })) { toast("Reminder message saved"); onClose(); }
  };
  return (
    <Sheet title="Reminder message" onClose={onClose}>
      <div className="stack">
        <Field label="Your message"><textarea rows={4} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <div className="chips">{PLACEHOLDERS.map((p) => <button type="button" key={p} onClick={() => setText(`${text} ${p}`)}>{p}</button>)}</div>
        <p className="preview">{fillReminder(text, { name: "Rahul", amount: money(300), date: "3 Dec", me: data.settings.name })}</p>
        <button type="button" className="btn" onClick={() => save(text)}>Save message</button>
        <button type="button" className="link" onClick={() => setText(DEFAULT_REMINDER)}>Use the original</button>
      </div>
    </Sheet>
  );
}

export function NudgeSheet({ name, phone = "", amount, since, onPhone, onClose }: { name: string; phone?: string; amount: number; since: string; onPhone: (phone: string) => void; onClose: () => void }) {
  const { data, toast } = useApp();
  const fill = () => fillReminder(data.settings.reminder, { name, amount: money(amount), date: since, me: data.settings.name });
  const [text, setText] = useState(fill), [number, setNumber] = useState(phone), [editing, setEditing] = useState(false), [error, setError] = useState("");
  const keep = () => { if (number.trim() !== phone) onPhone(number.trim()); };
  function send(kind: "whatsapp" | "sms") {
    if (kind === "whatsapp" && !whatsappNumber(number)) return setError("Add a mobile number with 10 digits, or with + and the country code.");
    if (kind === "sms" && number.replace(/\D/g, "").length < 5) return setError("Add a mobile number first.");
    setError(""); keep();
    window.location.href = kind === "whatsapp" ? whatsappLink(number, text) : smsLink(number, text);
  }
  const share = () => { keep(); shareText(text).then((how) => how === "copied" && toast("Reminder copied")).catch(() => toast("Couldn’t share")); };
  return (
    <Sheet title={`Remind ${name}`} onClose={onClose}>
      <div className="stack">
        <Field label="Mobile number"><input type="tel" inputMode="tel" maxLength={20} value={number} onChange={(e) => setNumber(e.target.value)} /></Field>
        <ContactButton onPick={(_, p) => setNumber(p)} />
        <Field label="Message"><textarea rows={4} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <button type="button" className="link" onClick={() => setEditing(true)}>Change my usual message</button>
        {error && <p role="alert" className="bad small">{error}</p>}
        <div className="providers">
          <button type="button" onClick={() => send("whatsapp")}><i><Icon name="whatsapp" /></i>WhatsApp</button>
          <button type="button" onClick={() => send("sms")}><i><Icon name="sms" /></i>SMS</button>
          <button type="button" onClick={share}><i><Icon name="share" /></i>More</button>
        </div>
      </div>
      {editing && <ReminderEditor onClose={() => setEditing(false)} />}
    </Sheet>
  );
}
