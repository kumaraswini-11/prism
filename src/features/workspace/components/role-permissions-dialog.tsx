"use client";

import { Check, Minus } from "lucide-react";

import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn-ui/table";
import { WORKSPACE_ROLE_PERMISSION_MATRIX } from "@/lib/permissions";

function PermissionValue({ granted }: { granted: boolean }) {
  return (
    <span className="flex justify-center">
      {granted ? (
        <Check aria-hidden className="size-4 text-foreground" />
      ) : (
        <Minus aria-hidden className="size-4 text-muted-foreground" />
      )}
      <span className="sr-only">{granted ? "Included" : "Not included"}</span>
    </span>
  );
}

// Fixed-role transparency only. This is deliberately not a permission editor:
// custom roles and resource-level exceptions are enterprise expansion, not v1.
export function RolePermissionsDialog() {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button type="button" variant="outline" size="sm">
            Compare roles
          </Button>
        }
      />
      <DialogContent className="max-h-svh overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Workspace role permissions</DialogTitle>
          <DialogDescription>
            Prism uses fixed owner, admin, and member roles. This matrix is
            read-only; permissions cannot be customized in v1.
          </DialogDescription>
        </DialogHeader>
        <Table>
          <TableCaption className="sr-only">
            Capabilities included with member, admin, and owner workspace roles
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Capability</TableHead>
              <TableHead scope="col" className="h-9 w-20 text-center">
                Member
              </TableHead>
              <TableHead scope="col" className="h-9 w-20 text-center">
                Admin
              </TableHead>
              <TableHead scope="col" className="h-9 w-20 text-center">
                Owner
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {WORKSPACE_ROLE_PERMISSION_MATRIX.map((capability) => (
              <TableRow key={capability.label}>
                <TableCell className="py-1.5 font-medium whitespace-normal">
                  {capability.label}
                </TableCell>
                <TableCell className="py-1.5">
                  <PermissionValue granted={capability.member} />
                </TableCell>
                <TableCell className="py-1.5">
                  <PermissionValue granted={capability.admin} />
                </TableCell>
                <TableCell className="py-1.5">
                  <PermissionValue granted={capability.owner} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          <p>Only owners can grant or remove the owner role.</p>
          <p>
            People can delete their own comments. Administrators cannot delete
            someone else&apos;s comments in v1.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
