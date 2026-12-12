import { PrismMark } from "@/components/prism-mark";
import { site } from "@/lib/site";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-12">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <PrismMark size={16} />
        </span>
        <span className="text-lg font-semibold">{site.name}</span>
      </div>
      {children}
    </div>
  );
}
