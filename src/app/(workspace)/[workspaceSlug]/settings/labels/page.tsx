import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { ItemGroup } from "@/components/shadcn-ui/item";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceLabelsWithUsage } from "@/data/label";
import {
  getWorkspacePermissions,
  requireWorkspaceAccess,
} from "@/data/workspace";
import {
  LabelFormDialog,
  LabelSettingsRow,
} from "@/features/settings/components/label-management";

export const metadata: Metadata = {
  title: "Labels",
};

async function LabelsSettings({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug: slug } = await params;
  const workspace = await requireWorkspaceAccess(slug);
  const [labels, permissions] = await Promise.all([
    getWorkspaceLabelsWithUsage(workspace.id),
    getWorkspacePermissions(workspace.id, [
      "labelCreate",
      "labelUpdate",
      "labelDelete",
    ]),
  ]);
  const workspaceLabels = labels.filter((label) => label.teamId === null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Workspace labels
          </h1>
          <p className="text-sm text-muted-foreground">
            Shared vocabulary available to every team. Team-specific labels live
            in that team's settings.
          </p>
        </div>
        {permissions.labelCreate ? (
          <LabelFormDialog
            slug={slug}
            teamId={null}
            trigger={
              <Button type="button">
                <Plus className="size-4" />
                New workspace label
              </Button>
            }
          />
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle render={<h2>Shared labels</h2>} />
          <CardDescription>
            Names are unique case-insensitively within the workspace scope.
            Deleting a label detaches it from issues without deleting the
            issues.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {workspaceLabels.length === 0 ? (
            <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
              No workspace labels yet.
            </p>
          ) : (
            <ItemGroup className="gap-0 overflow-hidden rounded-md border">
              {workspaceLabels.map((label) => (
                <LabelSettingsRow
                  key={label.id}
                  slug={slug}
                  label={label}
                  canUpdate={permissions.labelUpdate}
                  canDelete={permissions.labelDelete}
                />
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function LabelsSettingsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <LabelsSettings params={params} />
    </Suspense>
  );
}
