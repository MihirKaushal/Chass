export const SITE_SECTIONS = [
  {
    id: "home",
    label: "Home",
    href: "/",
    destination: "Home",
    leaveLabel: "Leave and go home",
  },
  {
    id: "customize",
    label: "Customize",
    href: "/customize",
    destination: "Customize",
    leaveLabel: "Leave and customize",
  },
  {
    id: "scanner",
    label: "Scanner",
    href: "/scanner",
    destination: "the Board Scanner",
    leaveLabel: "Leave and open scanner",
  },
  {
    id: "rulebook",
    label: "Rulebook",
    href: "/rulebook",
    destination: "the Rulebook",
    leaveLabel: "Leave and open rulebook",
  },
];

export function navigationDestination(href) {
  const path = (href || "").split(/[?#]/, 1)[0].replace(/\/$/, "") || "/";
  return (
    SITE_SECTIONS.find(
      (section) => (section.href.replace(/\/$/, "") || "/") === path,
    ) || { destination: "another page", leaveLabel: "Leave game" }
  );
}

// The section a freshly mounted nav highlights first: the previous page's
// section, so its indicator can slide over to the current one.
export function initialNavHighlight(active, previous) {
  if (!active || !previous || previous === active) return active;
  return SITE_SECTIONS.some((section) => section.id === previous) ? previous : active;
}
