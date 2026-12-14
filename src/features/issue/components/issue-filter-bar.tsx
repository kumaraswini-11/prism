"use client";

import {
  ArrowLeft,
  ChevronRight,
  CircleDashed,
  CircleUser,
  Flag,
  Folder,
  ListFilter,
  Repeat,
  Tag,
  X,
} from "lucide-react";
import { useQueryStates } from "nuqs";
import { type ReactNode, useState } from "react";

import { GenericAvatar } from "@/components/generic-avatar";
import { Button } from "@/components/shadcn-ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn-ui/dropdown-menu";
import { StateIcon } from "@/features/issue/components/state-icon";
import { filterParsers } from "@/features/issue/filter-params";
import { PRIORITIES } from "@/features/issue/priority";
import { cn } from "@/lib/utils";

// The Linear filter anatomy: ONE entry point — a menu of dimensions, not
// values. Picking a dimension swaps the menu content to its values (one
// panel at a time — the only arrangement that also fits narrow screens);
// applied filters render as removable chips so the bar reads as a sentence
// of the current filter state. Scales with filter types by construction —
// a new dimension is one entry in the config, not a new permanent chip.
// The URL contract is untouched: this is purely a control-surface change.
export type FilterBarData = {
  states: { id: string; name: string; color: string; category: string }[];
  members: {
    userId: string;
    name: string;
    email: string;
    image: string | null;
  }[];
  labels: { id: string; name: string; color: string }[];
  projects: { id: string; name: string }[];
  cycles: { id: string; name: string }[];
};

type DimensionKey =
  | "state"
  | "assignee"
  | "label"
  | "priority"
  | "project"
  | "cycle";

type Value = {
  id: string;
  name: string;
  marker?: ReactNode;
  secondary?: string;
};

export function IssueFilterBar({ data }: { data: FilterBarData }) {
  const [filters, setFilters] = useQueryStates(filterParsers, {
    shallow: false,
  });
  const [open, setOpen] = useState(false);
  const [dimension, setDimension] = useState<DimensionKey | null>(null);

  const toggleIn = (key: "state" | "assignee" | "label", id: string) => {
    const current = filters[key] ?? [];
    const next = current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id];
    void setFilters({ [key]: next.length ? next : null });
  };

  const togglePriority = (value: number) => {
    const current = filters.priority ?? [];
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    void setFilters({ priority: next.length ? next : null });
  };

  const dimensions: {
    key: DimensionKey;
    name: string;
    icon: ReactNode;
    values: Value[];
    multi: boolean;
    isSelected: (id: string) => boolean;
    onToggle: (id: string) => void;
    selectedNames: string[];
  }[] = [
    {
      key: "state",
      multi: true,
      name: "State",
      icon: <CircleDashed className="size-3.5" aria-hidden />,
      values: data.states.map((state) => ({
        id: state.id,
        name: state.name,
        marker: <StateIcon category={state.category} color={state.color} />,
      })),
      isSelected: (id) => (filters.state ?? []).includes(id),
      onToggle: (id) => toggleIn("state", id),
      selectedNames: data.states
        .filter((state) => (filters.state ?? []).includes(state.id))
        .map((state) => state.name),
    },
    {
      key: "assignee",
      multi: true,
      name: "Assignee",
      icon: <CircleUser className="size-3.5" aria-hidden />,
      values: data.members.map((member) => ({
        id: member.userId,
        name: member.name,
        marker: (
          <GenericAvatar
            className="size-4"
            name={member.name}
            src={member.image ?? undefined}
          />
        ),
        secondary: member.email,
      })),
      isSelected: (id) => (filters.assignee ?? []).includes(id),
      onToggle: (id) => toggleIn("assignee", id),
      selectedNames: data.members
        .filter((member) => (filters.assignee ?? []).includes(member.userId))
        .map((member) => member.name),
    },
    {
      key: "label",
      multi: true,
      name: "Label",
      icon: <Tag className="size-3.5" aria-hidden />,
      values: data.labels.map((label) => ({
        id: label.id,
        name: label.name,
        marker: (
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: label.color }}
          />
        ),
      })),
      isSelected: (id) => (filters.label ?? []).includes(id),
      onToggle: (id) => toggleIn("label", id),
      selectedNames: data.labels
        .filter((label) => (filters.label ?? []).includes(label.id))
        .map((label) => label.name),
    },
    {
      key: "priority",
      multi: true,
      name: "Priority",
      icon: <Flag className="size-3.5" aria-hidden />,
      values: PRIORITIES.map((priority) => ({
        id: String(priority.value),
        name: priority.label,
        marker: (
          <priority.icon
            aria-hidden
            className="size-3.5 shrink-0"
            style={priority.color ? { color: priority.color } : undefined}
          />
        ),
      })),
      isSelected: (id) => (filters.priority ?? []).includes(Number(id)),
      onToggle: (id) => togglePriority(Number(id)),
      selectedNames: PRIORITIES.filter((priority) =>
        (filters.priority ?? []).includes(priority.value),
      ).map((priority) => priority.label),
    },
    {
      key: "project",
      multi: false,
      name: "Project",
      icon: <Folder className="size-3.5" aria-hidden />,
      values: data.projects.map((project) => ({
        id: project.id,
        name: project.name,
      })),
      isSelected: (id) => filters.project === id,
      onToggle: (id) =>
        void setFilters({ project: filters.project === id ? null : id }),
      selectedNames: data.projects
        .filter((project) => project.id === filters.project)
        .map((project) => project.name),
    },
    {
      key: "cycle",
      multi: false,
      name: "Cycle",
      icon: <Repeat className="size-3.5" aria-hidden />,
      values: data.cycles.map((cycle) => ({
        id: cycle.id,
        name: cycle.name,
      })),
      isSelected: (id) => filters.cycle === id,
      onToggle: (id) =>
        void setFilters({ cycle: filters.cycle === id ? null : id }),
      selectedNames: data.cycles
        .filter((cycle) => cycle.id === filters.cycle)
        .map((cycle) => cycle.name),
    },
  ];

  const active = dimensions.filter((dim) => dim.selectedNames.length > 0);

  const clearAll = () =>
    void setFilters({
      state: null,
      assignee: null,
      label: null,
      priority: null,
      project: null,
      cycle: null,
    });

  const openAt = (key: DimensionKey) => {
    setDimension(key);
    setOpen(true);
  };

  const activeDimension = dimensions.find((dim) => dim.key === dimension);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <DropdownMenu
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setDimension(null);
          }
        }}
      >
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "text-xs font-normal",
                active.length > 0
                  ? "border-primary/50 text-foreground"
                  : "text-muted-foreground",
              )}
            />
          }
        >
          <ListFilter className="size-3" aria-hidden />
          Filter
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-56">
          {activeDimension ? (
            <>
              <DropdownMenuItem
                closeOnClick={false}
                onClick={() => setDimension(null)}
              >
                <ArrowLeft className="size-3.5" aria-hidden />
                {activeDimension.name}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {activeDimension.values.length === 0 ? (
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    No {activeDimension.name.toLowerCase()}s yet
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
              ) : activeDimension.multi ? (
                activeDimension.values.map((value) => (
                  <DropdownMenuCheckboxItem
                    key={value.id}
                    checked={activeDimension.isSelected(value.id)}
                    onCheckedChange={() => activeDimension.onToggle(value.id)}
                  >
                    <FilterValueRow value={value} />
                  </DropdownMenuCheckboxItem>
                ))
              ) : (
                // Single-select dimensions wear radio semantics — the
                // checkbox costume promises accumulation these dimensions
                // never deliver. The explicit "Any" row is the deselect
                // path, because re-clicking a radio never clears it.
                <DropdownMenuRadioGroup
                  value={
                    activeDimension.values.find((value) =>
                      activeDimension.isSelected(value.id),
                    )?.id ?? ""
                  }
                  onValueChange={(value) => {
                    if (value === "") {
                      const current = activeDimension.values.find((v) =>
                        activeDimension.isSelected(v.id),
                      );
                      if (current) {
                        activeDimension.onToggle(current.id);
                      }
                    } else if (!activeDimension.isSelected(value)) {
                      activeDimension.onToggle(value);
                    }
                  }}
                >
                  <DropdownMenuRadioItem value="">
                    Any {activeDimension.name.toLowerCase()}
                  </DropdownMenuRadioItem>
                  {activeDimension.values.map((value) => (
                    <DropdownMenuRadioItem key={value.id} value={value.id}>
                      <FilterValueRow value={value} />
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              )}
            </>
          ) : (
            <DropdownMenuGroup>
              <DropdownMenuLabel>Filter by…</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {dimensions.map((dim) => (
                <DropdownMenuItem
                  key={dim.key}
                  closeOnClick={false}
                  onClick={() => setDimension(dim.key)}
                >
                  {dim.icon}
                  {dim.name}
                  {dim.selectedNames.length > 0 ? (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {dim.selectedNames.length}
                    </span>
                  ) : null}
                  <ChevronRight
                    className="ml-auto size-3.5 text-muted-foreground"
                    aria-hidden
                  />
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {active.map((dim) => (
        <span
          key={dim.key}
          className="flex h-7 items-center gap-1 rounded-md border border-primary/50 px-1.5 text-xs"
        >
          <button
            className="flex items-center gap-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => openAt(dim.key)}
            type="button"
          >
            {dim.name}:{" "}
            <span className="text-muted-foreground">
              {dim.selectedNames[0]}
              {dim.selectedNames.length > 1
                ? ` +${dim.selectedNames.length - 1}`
                : ""}
            </span>
          </button>
          <button
            aria-label={`Remove ${dim.name} filter`}
            className="-mr-1 flex min-h-6 min-w-6 items-center justify-center self-stretch rounded-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => void setFilters({ [dim.key]: null })}
            type="button"
          >
            <X className="size-3" aria-hidden />
          </button>
        </span>
      ))}

      {active.length > 1 ? (
        <Button
          className="h-7 gap-1 px-2 text-xs text-muted-foreground"
          onClick={clearAll}
          size="sm"
          variant="ghost"
        >
          Clear all
        </Button>
      ) : null}
    </div>
  );
}

// The value row shared by checkbox and radio renderings — marker plus name
// plus optional secondary line.
function FilterValueRow({ value }: { value: Value }) {
  return (
    <span className="flex items-center gap-2">
      {value.marker}
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{value.name}</span>
        {value.secondary ? (
          <span className="truncate text-xs text-muted-foreground">
            {value.secondary}
          </span>
        ) : null}
      </span>
    </span>
  );
}
