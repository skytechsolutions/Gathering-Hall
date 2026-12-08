export function normalizePhoneNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0092")) return digits.slice(2);
  if (digits.startsWith("92")) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) return `92${digits}`;
  return digits;
}

export function validatePhoneNumber(phone: string): string | null {
  const normalized = normalizePhoneNumber(phone);
  if (!phone.trim()) return null;
  if (normalized.length < 7 || normalized.length > 15) {
    return "Enter a valid phone number with 7 to 15 digits.";
  }
  return null;
}

export function toWhatsAppHref(phone: string) {
  const normalized = normalizePhoneNumber(phone);
  return normalized ? `https://wa.me/${normalized}` : null;
}
