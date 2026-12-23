import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";


let activeNavigationBlocker = null;

function currentLocation() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function navigationAllowed(path) {
  return !activeNavigationBlocker || activeNavigationBlocker(path) !== false;
}


export function routeFromPath(pathname, search = "") {
  if (/^\/gambit\/?$/.test(pathname)) {
    return { name: "customize", preset: "gambit" };
  }

  if (/^\/customize\/?$/.test(pathname)) {
    const preset = new URLSearchParams(search).get("preset") || "";
    return { name: "customize", preset };
  }

  if (/^\/rulebook\/?$/.test(pathname)) {
    return { name: "rulebook" };
  }

  if (/^\/scanner\/?$/.test(pathname)) {
    return { name: "scanner" };
  }

  const joinMatch = pathname.match(/^\/join\/([^/]+)\/?$/);
  if (joinMatch) {
    return { name: "join", inviteToken: decodeURIComponent(joinMatch[1]) };
  }

  const gameMatch = pathname.match(/^\/game\/([^/]+)\/?$/);
  if (gameMatch) {
    return { name: "game", gameId: decodeURIComponent(gameMatch[1]) };
  }

  return { name: "home" };
}

export function routeKey(route) {
  return [route.name, route.gameId || "", route.inviteToken || ""].join(":");
}

// A page change cross-fades when the browser supports View Transitions and the
// visitor has not asked for reduced motion. Changes within one page, such as a
// query string or hash, apply directly.
export function shouldAnimateRouteChange(previous, next, environment = globalThis) {
  if (routeKey(previous) === routeKey(next)) return false;
  const doc = environment.document;
  if (typeof doc?.startViewTransition !== "function") return false;
  if (doc.visibilityState === "hidden") return false;
  return !environment.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// While a route's code or data is still loading it renders a full-page skeleton.
// Holding the outgoing snapshot briefly lets the fade land on the real page; the
// limit keeps a slow network from freezing the screen.
const PAGE_SETTLE_LIMIT_MS = 400;

function pageSettled(limit = PAGE_SETTLE_LIMIT_MS) {
  const started = Date.now();
  return new Promise((resolve) => {
    const check = () => {
      const loading = document.querySelector(".page-skeleton:not(.is-embedded)");
      if (!loading || Date.now() - started >= limit) resolve();
      // Rendering is paused during the update, so poll with timers, not frames.
      else window.setTimeout(check, 16);
    };
    check();
  });
}

export function navigate(path, { replace = false, bypassBlocker = false, scrollToTop = false } = {}) {
  if (!bypassBlocker && !navigationAllowed(path)) return false;
  if (replace) {
    window.history.replaceState({}, "", path);
  } else {
    window.history.pushState({}, "", path);
  }
  window.dispatchEvent(new PopStateEvent("popstate", {
    state: { chassNavigationApproved: true, chassScrollToTop: scrollToTop },
  }));
  return true;
}

export function shouldHandleAppLink(event, origin = window.location.origin) {
  return !event.defaultPrevented
    && event.button === 0
    && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
    && (!event.currentTarget.target || event.currentTarget.target === "_self")
    && event.currentTarget.origin === origin
    && !event.currentTarget.hasAttribute("download");
}

export function useNavigationBlocker(blocker, enabled) {
  const blockerRef = useRef(blocker);
  blockerRef.current = blocker;

  useEffect(() => {
    if (!enabled) return undefined;
    const registered = (path) => blockerRef.current(path);
    activeNavigationBlocker = registered;
    const warnBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => {
      if (activeNavigationBlocker === registered) activeNavigationBlocker = null;
      window.removeEventListener("beforeunload", warnBeforeUnload);
    };
  }, [enabled]);
}

export function useRoute() {
  const [route, setRoute] = useState(() => routeFromPath(
    window.location.pathname,
    window.location.search
  ));
  const acceptedLocationRef = useRef(currentLocation());
  const routeRef = useRef(route);
  routeRef.current = route;

  useEffect(() => {
    const handleLocationChange = (event) => {
      const nextLocation = currentLocation();
      const approved = event.state?.chassNavigationApproved === true;
      if (!approved && nextLocation !== acceptedLocationRef.current) {
        if (!navigationAllowed(nextLocation)) {
          window.history.pushState({}, "", acceptedLocationRef.current);
          return;
        }
      }
      acceptedLocationRef.current = nextLocation;
      const nextRoute = routeFromPath(window.location.pathname, window.location.search);
      const scrollToTop = event.state?.chassScrollToTop === true;
      if (shouldAnimateRouteChange(routeRef.current, nextRoute)) {
        routeRef.current = nextRoute;
        // Scrolling inside the update keeps the outgoing snapshot where the
        // visitor left it, so the page fades instead of jumping first.
        document.startViewTransition(() => {
          flushSync(() => setRoute(nextRoute));
          if (scrollToTop) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
          return pageSettled();
        });
        return;
      }
      routeRef.current = nextRoute;
      setRoute(nextRoute);
      if (scrollToTop) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };
    window.addEventListener("popstate", handleLocationChange);
    return () => window.removeEventListener("popstate", handleLocationChange);
  }, []);

  return route;
}
