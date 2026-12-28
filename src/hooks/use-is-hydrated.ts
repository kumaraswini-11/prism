import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

// False on the server and during every hydration pass — including streamed
// Suspense boundaries that hydrate after sibling effects or interactions have
// already updated shared context state. Pairs with useIsMobile for hydration-
// safe rendering inside Suspense boundaries.
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
