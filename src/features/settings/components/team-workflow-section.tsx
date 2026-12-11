import { Plus } from "lucide-react";

import { Badge } from "@/components/shadcn-ui/badge";
import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/shadcn-ui/item";
import {
  WorkflowStateControls,
  WorkflowStateFormDialog,
} from "@/features/settings/components/workflow-management";
import { CONFIGURABLE_WORKFLOW_CATEGORIES } from "@/lib/workflow-categories";

type WorkflowStateRow = {
  id: string;
  teamId: string;
  name: string;
  color: string;
  category: string;
  isDefault: boolean;
};

// Workflow is team-owned. Category headings are fixed by the domain model;
// teams customize the states inside them rather than inventing categories.
export function TeamWorkflowSection({
  slug,
  teamId,
  states,
  canConfigure,
}: {
  slug: string;
  teamId: string;
  states: WorkflowStateRow[];
  canConfigure: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle role="heading" aria-level={2}>
            Workflow
          </CardTitle>
          <CardDescription>
            States used by this team's issues. Categories are fixed; states
            inside them are configurable.
          </CardDescription>
        </div>
        {canConfigure ? (
          <CardAction>
            <WorkflowStateFormDialog
              slug={slug}
              teamId={teamId}
              trigger={
                <Button type="button" variant="outline" size="sm">
                  <Plus className="size-4" />
                  Add state
                </Button>
              }
            />
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {CONFIGURABLE_WORKFLOW_CATEGORIES.map((category) => {
          const categoryStates = states.filter(
            (state) => state.category === category.value,
          );
          return (
            <section key={category.value} className="flex flex-col gap-2">
              <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {category.label}
              </h3>
              {categoryStates.length === 0 ? (
                <p className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
                  No states in this category.
                </p>
              ) : (
                <ItemGroup className="overflow-hidden rounded-lg border">
                  {categoryStates.map((state, index) => (
                    <Item
                      key={state.id}
                      size="sm"
                      className="rounded-none border-x-0 border-t-0 border-b last:border-b-0"
                    >
                      <ItemMedia variant="icon" className="size-5">
                        <span
                          className="size-3 rounded-full"
                          style={{ backgroundColor: state.color }}
                          aria-hidden
                        />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>
                          {state.name}
                          {state.isDefault ? (
                            <Badge variant="secondary" className="ml-2">
                              Default
                            </Badge>
                          ) : null}
                        </ItemTitle>
                        <ItemDescription>{category.label}</ItemDescription>
                      </ItemContent>
                      {canConfigure ? (
                        <ItemActions>
                          <WorkflowStateControls
                            slug={slug}
                            state={{
                              id: state.id,
                              teamId: state.teamId,
                              name: state.name,
                              color: state.color,
                              category: state.category,
                              isDefault: state.isDefault,
                            }}
                            first={index === 0}
                            last={index === categoryStates.length - 1}
                            categoryCount={categoryStates.length}
                          />
                        </ItemActions>
                      ) : null}
                    </Item>
                  ))}
                </ItemGroup>
              )}
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}
