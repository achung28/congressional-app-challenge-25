// Rules for display names (they are cleaned first, see cleanDisplayName).

/** The key of a name in "handles": upper/lower case and the invisible parts of an emoji don't make a different name. */
export function handleKey(name: string) {
  return encodeURIComponent(name.replace(/[\u200D\uFE0F]/g, "").toLocaleLowerCase("en-US"));
}

/** Why a cleaned name can't be used, or "" when it is fine. */
export function nameProblem(name: string): string {
  if (!/[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(name) || /^__.*__$/.test(name)) {
    return "Please choose a different display name.";
  }
  // Cyrillic and Greek have letters that look exactly like Latin ones. Korean with Latin letters is fine.
  if (/\p{Script=Latin}/u.test(name) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(name)) {
    return "Please don't mix Latin letters with Cyrillic or Greek letters in your name.";
  }
  return "";
}
