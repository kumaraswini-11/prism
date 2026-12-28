"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { useSidebar } from "@/components/shadcn-ui/sidebar";

type AiWorkspaceContextValue = {
  open: boolean;
  setOpen: (next: boolean) => void;
  toggle: () => void;
};

const AiWorkspaceContext = createContext<AiWorkspaceContextValue | null>(null);

// Owns AI Copilot drawer open state, Cmd/Ctrl+J shortcut, and automatic
// left-sidebar collapse to icon-rail mode while the drawer is open on desktop
// (restoring the user's previous sidebar state on close).
export function AiWorkspaceProvider({ children }: { children: ReactNode }) {
  const { open: sidebarOpen, setOpen: setSidebarOpen, isMobile } = useSidebar();
  const [open, setOpenState] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;
  const previousSidebarOpenRef = useRef<boolean | null>(null);
  const sidebarOpenRef = useRef(sidebarOpen);
  sidebarOpenRef.current = sidebarOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (openRef.current === next) return;
      openRef.current = next;
      setOpenState(next);
      if (!isMobile) {
        if (next) {
          previousSidebarOpenRef.current = sidebarOpenRef.current;
          if (sidebarOpenRef.current) {
            setSidebarOpen(false);
          }
        } else if (previousSidebarOpenRef.current !== null) {
          setSidebarOpen(previousSidebarOpenRef.current);
          previousSidebarOpenRef.current = null;
        }
      }
    },
    [isMobile, setSidebarOpen],
  );

  const toggle = useCallback(() => {
    setOpen(!openRef.current);
  }, [setOpen]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        toggle();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  return (
    <AiWorkspaceContext value={{ open, setOpen, toggle }}>
      {children}
    </AiWorkspaceContext>
  );
}

export function useAiWorkspace() {
  const ctx = useContext(AiWorkspaceContext);
  if (!ctx) {
    throw new Error("useAiWorkspace must be used within AiWorkspaceProvider.");
  }
  return ctx;
}
