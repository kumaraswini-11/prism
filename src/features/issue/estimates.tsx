import { SelectItem } from "@/components/shadcn-ui/select";
import { ESTIMATE_SCALE } from "@/features/issue/schemas";

// THE estimate vocabulary — the scale itself lives in schemas.ts because
// validation is its contract; what lives here is the single presentation
// derivation: how a point value reads ("3 points") and how unset reads
// ("No estimate"). The empty string is the unset sentinel in every picker.
// Same contract as priority.ts: consumers derive both the Select `items`
// projection and the rendered options from this one place.
export const ESTIMATE_OPTIONS = [
  { value: "", label: "No estimate" },
  ...ESTIMATE_SCALE.map((points) => ({
    value: String(points),
    label: `${points} points`,
  })),
];

export function EstimateSelectItems() {
  return ESTIMATE_OPTIONS.map((entry) => (
    <SelectItem key={entry.value} value={entry.value}>
      {entry.label}
    </SelectItem>
  ));
}
