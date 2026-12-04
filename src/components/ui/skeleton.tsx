import { cn } from "@/lib/utils";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-md bg-[#e8ebf0] motion-safe:animate-pulse", className)}
    />
  );
}

export function SkeletonStatus({ children }: { children: string }) {
  return <span className="sr-only" role="status">{children}</span>;
}
