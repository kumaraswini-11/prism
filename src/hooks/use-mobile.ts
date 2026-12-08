import * as React from "react";

const MOBILE_BREAKPOINT = 768;
const QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function getSnapshot() {
  return window.matchMedia(QUERY).matches;
}

// False on the server AND during every hydration pass — including Suspense
// boundaries that hydrate late, after effects elsewhere have already run.
// useState+useEffect cannot guarantee that: a streamed boundary hydrating
// after the effect flip would render the mobile tree over server-rendered
// desktop markup, forcing React to discard and regenerate the boundary.
// useSyncExternalStore is React's prescribed mechanism for exactly this
// hydration-dependent external state.
function getServerSnapshot() {
  return false;
}

export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
