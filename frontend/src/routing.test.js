import assert from "node:assert/strict";
import test from "node:test";

import { routeFromPath, routeKey, shouldAnimateRouteChange, shouldHandleAppLink } from "./routing.js";

test("the Rulebook has a dedicated route", () => {
  assert.deepEqual(routeFromPath("/rulebook"), { name: "rulebook" });
  assert.deepEqual(routeFromPath("/rulebook/"), { name: "rulebook" });
});

test("Scanner is a first-class same-tab route", () => {
  assert.deepEqual(routeFromPath("/scanner"), { name: "scanner" });
  assert.deepEqual(routeFromPath("/scanner/"), { name: "scanner" });
});

test("customize presets are parsed from the supplied search string", () => {
  assert.deepEqual(routeFromPath("/customize", "?preset=gambit"), {
    name: "customize",
    preset: "gambit",
  });
});

function linkEvent(overrides = {}, anchor = {}) {
  return {
    button: 0,
    currentTarget: { target: "", origin: "https://playchass.vercel.app", hasAttribute: () => false, ...anchor },
    ...overrides,
  };
}

test("ordinary Rulebook link clicks use same-tab client-side navigation", () => {
  assert.equal(shouldHandleAppLink(linkEvent(), "https://playchass.vercel.app"), true);
});

test("navigation links respect modifier keys, external URLs, downloads, and cancelled events", () => {
  const origin = "https://playchass.vercel.app";
  for (const event of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) {
    assert.equal(shouldHandleAppLink(linkEvent(event), origin), false);
  }
  assert.equal(shouldHandleAppLink(linkEvent({}, { target: "_blank" }), origin), false);
  assert.equal(shouldHandleAppLink(linkEvent({}, { origin: "https://example.com" }), origin), false);
  assert.equal(shouldHandleAppLink(linkEvent({}, { hasAttribute: () => true }), origin), false);
});

function transitionEnvironment({ supported = true, reducedMotion = false, hidden = false } = {}) {
  return {
    document: {
      visibilityState: hidden ? "hidden" : "visible",
      ...(supported ? { startViewTransition() {} } : {}),
    },
    matchMedia: (query) => ({ matches: query === "(prefers-reduced-motion: reduce)" && reducedMotion }),
  };
}

test("page changes cross-fade only between different pages", () => {
  const environment = transitionEnvironment();
  assert.equal(shouldAnimateRouteChange(routeFromPath("/"), routeFromPath("/rulebook"), environment), true);
  assert.equal(shouldAnimateRouteChange(routeFromPath("/game/a"), routeFromPath("/game/b"), environment), true);
  assert.equal(shouldAnimateRouteChange(routeFromPath("/customize"), routeFromPath("/customize", "?preset=gambit"), environment), false);
  assert.equal(routeKey(routeFromPath("/rulebook")), routeKey(routeFromPath("/rulebook/")));
});

test("page cross-fades respect reduced motion, hidden tabs, and unsupported browsers", () => {
  const from = routeFromPath("/");
  const to = routeFromPath("/scanner");
  assert.equal(shouldAnimateRouteChange(from, to, transitionEnvironment({ reducedMotion: true })), false);
  assert.equal(shouldAnimateRouteChange(from, to, transitionEnvironment({ hidden: true })), false);
  assert.equal(shouldAnimateRouteChange(from, to, transitionEnvironment({ supported: false })), false);
});
