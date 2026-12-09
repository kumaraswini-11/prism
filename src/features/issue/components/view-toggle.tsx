"use client";

import { useQueryState } from "nuqs";

import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/segmented-control/segmented-control";
import { ISSUE_VIEWS } from "@/features/issue/views";

// List/board are two renderings of the same ordering. The domain adapter
// over the generic SegmentedControl: owns the param name and the navigation
// semantics, while the option set itself derives from the canonical view
// definitions — table and calendar become data additions, not edits here.
// shallow: false because filtering and display are server-read — the URL is
// the contract, so the server must see the navigation.
export function ViewToggle({ display }: { display: "list" | "board" }) {
  const [, setDisplay] = useQueryState("display", {
    shallow: false,
  });

  return (
    <SegmentedControl
      value={display}
      onValueChange={(mode) =>
        void setDisplay(mode === ISSUE_VIEWS[0]?.value ? null : mode)
      }
      aria-label="View"
    >
      {ISSUE_VIEWS.map((view) => (
        <SegmentedControlItem key={view.value} value={view.value}>
          <view.icon className="size-3.5" aria-hidden />
          {/* Icon-only below sm — but sr-only rather than hidden, because
              display:none would strip the segment's accessible name too. */}
          <span className="max-sm:sr-only">{view.label}</span>
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
