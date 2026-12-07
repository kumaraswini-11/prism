import { Button } from "@/components/shadcn-ui/button";
import { Separator } from "@/components/shadcn-ui/separator";

// Shared OAuth + divider block used by both auth forms.
// TODO(auth): wire providers to the auth backend.
export function OAuthButtons() {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="outline">
          GitHub
        </Button>
        <Button type="button" variant="outline">
          Google
        </Button>
      </div>
      <div className="my-6 flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-11 font-medium tracking-wide text-muted-foreground uppercase">
          Or continue with email
        </span>
        <Separator className="flex-1" />
      </div>
    </>
  );
}
