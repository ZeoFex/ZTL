/** Titles a Host picks at sign-up. Shown before their name to students. */
export const HOST_TITLES = ["Prof.", "Assoc. Prof.", "Dr.", "Rev.", "Mr.", "Mrs.", "Ms.", "Miss"] as const;

export type HostTitle = (typeof HOST_TITLES)[number];

export function isHostTitle(value: unknown): value is HostTitle {
  return typeof value === "string" && (HOST_TITLES as readonly string[]).includes(value);
}

export function hostDisplayName(title: string, firstName: string, lastName: string) {
  return [title, firstName, lastName].map((part) => part.trim()).filter(Boolean).join(" ");
}
