"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import type { ReactNode } from "react";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/shadcn-ui/tabs";

// Interactivity-only shell: the lists themselves arrive server-rendered as
// slots, so tab switching costs nothing — no round trip, no refetch. Counts
// ride on the triggers because the number is the scanning cue.
export function MyWorkTabs({
  assignedCount,
  createdCount,
  assigned,
  created,
}: {
  assignedCount: number;
  createdCount: number;
  assigned: ReactNode;
  created: ReactNode;
}) {
  // The active tab is URL state (?tab=) like every other piece of
  // workspace UI state — deep-linkable, back-button-aware. Shallow because
  // both lists are already server-rendered in the slots; nothing refetches.
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(["assigned", "created"]).withDefault("assigned"),
  );

  return (
    <Tabs value={tab} onValueChange={(value) => void setTab(value)}>
      <TabsList>
        <TabsTrigger value="assigned">
          Assigned
          <span className="text-xs tabular-nums">{assignedCount}</span>
        </TabsTrigger>
        <TabsTrigger value="created">
          Created
          <span className="text-xs tabular-nums">{createdCount}</span>
        </TabsTrigger>
      </TabsList>
      <TabsContent value="assigned" className="pt-4">
        {assigned}
      </TabsContent>
      <TabsContent value="created" className="pt-4">
        {created}
      </TabsContent>
    </Tabs>
  );
}
