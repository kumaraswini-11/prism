"use client";

import {
  CircleUserRound,
  FolderKanban,
  FolderPlus,
  Home,
  Inbox,
  Keyboard,
  Search,
  SunMoon,
  Users,
  UsersRound,
} from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, useTransition } from "react";

import { searchWorkspaceIssuesAction } from "@/app/(workspace)/[workspaceSlug]/actions";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/shadcn-ui/command";
import { Kbd } from "@/components/shadcn-ui/kbd";
import { PriorityIcon } from "@/features/issue/components/priority-icon";
import { StateIcon } from "@/features/issue/components/state-icon";
import { CreateProjectDialog } from "@/features/project/components/create-project-dialog";
import { CreateTeamDialog } from "@/features/team/components/create-team-dialog";
import { SHORTCUTS_EVENT } from "@/features/workspace/shortcuts";

type SearchResult = {
  id: string;
  title: string;
  teamKey: string;
  number: number;
  stateCategory: string;
  stateColor: string;
  priority: number;
};

// The workspace-wide jump surface. Navigation destinations resolve
// server-side and arrive as props — the palette itself never fetches for
// structure; the only client-side fetch is search-as-you-type, debounced,
// because that is genuinely request-time data. Keyboard access is the
// point: one chord (cmd/ctrl-K) from anywhere in the workspace.
export function CommandPalette({
  workspaceSlug,
  teams,
  canCreateProject,
  canCreateTeam,
}: {
  workspaceSlug: string;
  teams: { id: string; name: string; key: string }[];
  canCreateProject: boolean;
  canCreateTeam: boolean;
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const searchSeqRef = useRef(0);
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  // ⌘ vs Ctrl is platform truth the server cannot know — resolve after
  // hydration rather than guess and mismatch. Defaulting to the mac glyph
  // would be wrong for the majority; neutral until mounted.
  const [isMac, setIsMac] = useState(false);
  useEffect(() => {
    setIsMac(/mac/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const seq = ++searchSeqRef.current;
    if (!query.trim()) {
      setResults([]);
      setSearchError(null);
      return;
    }
    const handle = setTimeout(() => {
      startTransition(async () => {
        try {
          const next = await searchWorkspaceIssuesAction(workspaceSlug, query);
          if (searchSeqRef.current === seq) {
            setResults(next);
            setSearchError(null);
          }
        } catch {
          if (searchSeqRef.current === seq) {
            setResults([]);
            setSearchError("Search failed. Try again.");
          }
        }
      });
    }, 250);
    return () => clearTimeout(handle);
  }, [query, workspaceSlug]);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href as Route);
  }

  const destinations = [
    { title: "Home", href: `/${workspaceSlug}`, icon: Home, chord: "g h" },
    {
      title: "My Work",
      href: `/${workspaceSlug}/my-work`,
      icon: CircleUserRound,
      chord: "g m",
    },
    {
      title: "Projects",
      href: `/${workspaceSlug}/projects`,
      icon: FolderKanban,
      chord: "g p",
    },
    {
      title: "Members",
      href: `/${workspaceSlug}/settings/members`,
      icon: Users,
    },
  ];

  return (
    <>
      {/* Two triggers, one surface: the input-styled affordance on desktop
          (where the chord hint matters), a bare icon button below md —
          touch users get the same search instead of no search at all. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-8 w-52 items-center gap-2 rounded-lg border bg-muted/40 px-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground md:flex"
      >
        <Search className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">Search or jump to…</span>
        <Kbd className="ml-auto">{isMac ? "⌘K" : "Ctrl K"}</Kbd>
      </button>
      <button
        type="button"
        aria-label="Search or jump to"
        onClick={() => setOpen(true)}
        className="flex size-8 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground md:hidden"
      >
        <Search className="size-4" aria-hidden />
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <Command>
          <CommandInput
            placeholder="Jump to a page or find an issue…"
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>
              {isPending
                ? "Searching…"
                : searchError
                  ? searchError
                  : "Nothing found."}
            </CommandEmpty>
            {results.length > 0 ? (
              <CommandGroup heading="Issues">
                {results.map((issue) => (
                  <CommandItem
                    key={issue.id}
                    value={`${issue.teamKey}-${issue.number} ${issue.title}`}
                    onSelect={() =>
                      go(
                        `/${workspaceSlug}/issues/${issue.teamKey}-${issue.number}`,
                      )
                    }
                  >
                    <StateIcon
                      category={issue.stateCategory}
                      color={issue.stateColor}
                    />
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {issue.teamKey}-{issue.number}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {issue.title}
                    </span>
                    <CommandShortcut className="flex shrink-0 items-center">
                      <PriorityIcon priority={issue.priority} />
                    </CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {results.length > 0 ? <CommandSeparator /> : null}
            {canCreateProject || canCreateTeam ? (
              <CommandGroup heading="Create">
                {canCreateProject ? (
                  <CommandItem
                    value="New project"
                    onSelect={() => {
                      setOpen(false);
                      setProjectDialogOpen(true);
                    }}
                  >
                    <FolderPlus aria-hidden />
                    <span className="min-w-0 flex-1 truncate">New project</span>
                  </CommandItem>
                ) : null}
                {canCreateTeam ? (
                  <CommandItem
                    value="New team"
                    onSelect={() => {
                      setOpen(false);
                      setTeamDialogOpen(true);
                    }}
                  >
                    <UsersRound aria-hidden />
                    <span className="min-w-0 flex-1 truncate">New team</span>
                  </CommandItem>
                ) : null}
              </CommandGroup>
            ) : null}
            <CommandGroup heading="Go to">
              {destinations.map((item) => (
                <CommandItem
                  key={item.title}
                  value={item.title}
                  onSelect={() => go(item.href)}
                >
                  <item.icon aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  {item.chord ? (
                    <CommandShortcut className="shrink-0">
                      <Kbd>{item.chord}</Kbd>
                    </CommandShortcut>
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
            {teams.length > 0 ? (
              <CommandGroup heading="Teams">
                {teams.map((team) => (
                  <CommandItem
                    key={team.id}
                    value={`${team.name} ${team.key}`}
                    onSelect={() =>
                      go(`/${workspaceSlug}/teams/${team.key}/issues`)
                    }
                  >
                    <Inbox aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{team.name}</span>
                    <CommandShortcut className="shrink-0 tracking-wider">
                      {team.key}
                    </CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            <CommandGroup heading="Preferences">
              <CommandItem
                value="Toggle light dark theme appearance"
                onSelect={() => {
                  setTheme(resolvedTheme === "dark" ? "light" : "dark");
                  setOpen(false);
                }}
              >
                <SunMoon aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  Toggle light/dark theme
                </span>
                <CommandShortcut className="shrink-0">
                  <Kbd>{isMac ? "⇧⌘L" : "Ctrl ⇧ L"}</Kbd>
                </CommandShortcut>
              </CommandItem>
            </CommandGroup>
            <CommandGroup heading="Help">
              <CommandItem
                value="Keyboard shortcuts"
                onSelect={() => {
                  setOpen(false);
                  document.dispatchEvent(new CustomEvent(SHORTCUTS_EVENT));
                }}
              >
                <Keyboard aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  Keyboard shortcuts
                </span>
                <CommandShortcut className="shrink-0">
                  <Kbd>?</Kbd>
                </CommandShortcut>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
      {canCreateProject ? (
        <CreateProjectDialog
          workspaceSlug={workspaceSlug}
          open={projectDialogOpen}
          onOpenChange={setProjectDialogOpen}
        />
      ) : null}
      {canCreateTeam ? (
        <CreateTeamDialog
          workspaceSlug={workspaceSlug}
          open={teamDialogOpen}
          onOpenChange={setTeamDialogOpen}
        />
      ) : null}
    </>
  );
}
