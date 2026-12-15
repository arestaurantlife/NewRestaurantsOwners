/** Decode saved entities without interpreting any markup as HTML. */
export function decodePlainText(value: string): string {
  if (!value.includes("&")) return value;
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value.replace(/</g, "&lt;");
  return textarea.value;
}