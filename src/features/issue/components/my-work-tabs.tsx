"use client";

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
  return (
    <Tabs defaultValue="assigned">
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
