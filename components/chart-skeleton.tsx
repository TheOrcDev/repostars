import { LoaderCircle } from "lucide-react";

export function ChartSkeleton() {
  return (
    <div
      className="flex h-[min(60vh,600px)] min-h-80 items-center justify-center gap-3 rounded-2xl bg-card text-muted-foreground text-sm"
      role="status"
    >
      <LoaderCircle
        aria-hidden
        className="motion-safe:animate-spin"
        size={18}
      />
      Loading star history…
    </div>
  );
}
