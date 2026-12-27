// Reminder messages: the person's own wording, filled in and handed to WhatsApp or SMS.
export const DEFAULT_REMINDER = "Hi {name}, a friendly nudge: {amount} is still pending from {date}. Send it over when you can. {me}";
export const PLACEHOLDERS = ["{name}", "{amount}", "{date}", "{me}"] as const;

export function fillReminder(template: string | undefined, values: { name: string; amount: string; date: string; me: string }) {
  return (template?.trim() || DEFAULT_REMINDER)
    .replace(/\{(name|amount|date|me)\}/g, (_, key: keyof typeof values) => values[key])
    .replace(/[ \t]{2,}/g, " ").trim();
}
// WhatsApp wants the country code and digits only. Ten-digit numbers are taken as Indian.
export function whatsappNumber(phone = "") {
  const international = phone.trim().startsWith("+");
  let digits = phone.replace(/\D/g, "");
  if (!international) {
    digits = digits.replace(/^00/, "");
    if (/^0\d{10}$/.test(digits)) digits = digits.slice(1);
    if (digits.length === 10) digits = `91${digits}`;
  }
  return digits.length >= 11 && digits.length <= 15 ? digits : "";
}
export const whatsappLink = (phone: string, text: string) => `https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(text)}`;
export const smsLink = (phone: string, text: string) => `sms:${phone.replace(/[^\d+]/g, "")}?body=${encodeURIComponent(text)}`;
