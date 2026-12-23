import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { shouldHandleAppLink } from "../routing";
import { SITE_SECTIONS, initialNavHighlight } from "../siteNavigation";
import AppLink from "./AppLink";

// Every page mounts its own nav. Remembering which link the previous nav
// highlighted lets the next one start its indicator there and slide it to the
// current page instead of jumping.
let lastHighlightedSection = null;

function placeIndicator(indicator, section) {
  const link = indicator?.parentElement?.querySelector(`[data-nav-section="${section}"]`);
  if (!link) return false;
  indicator.style.width = `${link.offsetWidth}px`;
  indicator.style.height = `${link.offsetHeight}px`;
  indicator.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop}px)`;
  return true;
}

function SiteNavLinks({ active, onHome, onCustomize, tabs = false }) {
  const actions = { home: onHome, customize: onCustomize };
  const indicatorRef = useRef(null);
  const [highlighted, setHighlighted] = useState(() => initialNavHighlight(active, lastHighlightedSection));
  const highlightedRef = useRef(highlighted);
  highlightedRef.current = highlighted;

  useLayoutEffect(() => {
    const indicator = indicatorRef.current;
    if (!highlighted || !placeIndicator(indicator, highlighted)) return;
    lastHighlightedSection = highlighted;
    if (!indicator.dataset.ready) {
      // Commit the starting position before enabling transitions so the first
      // placement never animates in from the corner.
      void indicator.offsetWidth;
      indicator.dataset.ready = "true";
    }
  }, [highlighted]);

  useEffect(() => {
    if (!active) {
      lastHighlightedSection = null;
      return undefined;
    }
    if (highlightedRef.current === active) return undefined;
    const frame = window.requestAnimationFrame(() => setHighlighted(active));
    return () => window.cancelAnimationFrame(frame);
  }, [active]);

  useEffect(() => {
    const indicator = indicatorRef.current;
    const nav = indicator?.parentElement;
    if (!nav || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => placeIndicator(indicator, highlightedRef.current));
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  const links = SITE_SECTIONS.map((section) => {
    const current = active === section.id;
    const props = {
      "data-nav-section": section.id,
      className: [
        tabs ? "tab" : "",
        "site-nav-button",
        current ? "active" : "",
        highlighted === section.id ? "is-highlighted" : "",
      ].filter(Boolean).join(" "),
      "aria-current": current ? "page" : undefined,
    };
    if (actions[section.id]) {
      // Real links keep open-in-new-tab and link semantics; a plain click goes
      // through the page's handler so leave confirmations still apply.
      return (
        <a
          key={section.id}
          {...props}
          href={section.href}
          onClick={(event) => {
            if (!shouldHandleAppLink(event)) return;
            event.preventDefault();
            actions[section.id]();
          }}
        >
          {section.label}
        </a>
      );
    }
    if (current)
      return (
        <span key={section.id} {...props}>
          {section.label}
        </span>
      );
    return (
      <AppLink key={section.id} {...props} href={section.href}>
        {section.label}
      </AppLink>
    );
  });

  return (
    <>
      {active ? <span ref={indicatorRef} className="site-nav-indicator" aria-hidden="true" /> : null}
      {links}
    </>
  );
}

export default SiteNavLinks;
