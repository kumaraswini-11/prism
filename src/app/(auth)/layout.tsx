import { Triangle } from "lucide-react";

import { site } from "@/lib/site";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-12">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Triangle className="size-4" aria-hidden />
        </span>
        <span className="text-lg font-semibold">{site.name}</span>
      </div>
      {children}
    </div>
  );
}
