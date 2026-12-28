/** The country this device is in, going by its clock and then its language. */
export const HOME = Intl.DateTimeFormat().resolvedOptions().timeZone.startsWith("Australia/") ? "au" : (new Intl.Locale(navigator.language).region ?? "").toLowerCase();
