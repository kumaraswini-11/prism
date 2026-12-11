import { Plus } from "lucide-react";

import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { ItemGroup } from "@/components/shadcn-ui/item";
import { LabelBadge } from "@/features/label/components/label-badge";
import {
  LabelFormDialog,
  LabelSettingsRow,
} from "@/features/settings/components/label-management";

type LabelRow = {
  id: string;
  teamId: string | null;
  name: string;
  color: string;
  usageCount: number;
};

// Labels follow ownership: workspace labels are inherited context; team
// labels are created and edited here, in the team that owns them.
export function TeamLabelSection({
  slug,
  teamId,
  workspaceLabels,
  teamLabels,
  canCreate,
  canUpdate,
  canDelete,
}: {
  slug: string;
  teamId: string;
  workspaceLabels: LabelRow[];
  teamLabels: LabelRow[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle role="heading" aria-level={2}>
            Labels
          </CardTitle>
          <CardDescription>
            Team labels apply only to this team's issues. Workspace labels are
            shared and remain managed in workspace settings.
          </CardDescription>
        </div>
        {canCreate ? (
          <CardAction>
            <LabelFormDialog
              slug={slug}
              teamId={teamId}
              trigger={
                <Button type="button" variant="outline" size="sm">
                  <Plus className="size-4" />
                  Add team label
                </Button>
              }
            />
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {workspaceLabels.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Inherited workspace labels
            </h3>
            <div className="flex flex-wrap gap-2">
              {workspaceLabels.map((label) => (
                <LabelBadge
                  key={label.id}
                  name={label.name}
                  color={label.color}
                />
              ))}
            </div>
          </section>
        ) : null}

        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Team labels
          </h3>
          {teamLabels.length === 0 ? (
            <p className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
              No team labels yet.
            </p>
          ) : (
            <ItemGroup className="gap-0 overflow-hidden rounded-lg border">
              {teamLabels.map((label) => (
                <LabelSettingsRow
                  key={label.id}
                  slug={slug}
                  label={label}
                  canUpdate={canUpdate}
                  canDelete={canDelete}
                />
              ))}
            </ItemGroup>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
