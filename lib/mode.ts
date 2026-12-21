// This public flag selects the static client. Never put provider credentials in public variables.
export const localMode = process.env.NEXT_PUBLIC_PAGES === "1";
