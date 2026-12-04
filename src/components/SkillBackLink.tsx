import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SkillBackLink({ href, label, className }: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <Link href={href} className={cn(
      "group inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-full pr-2 text-sm font-semibold text-zinc-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700",
      className,
    )}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-950 text-white transition-colors group-hover:bg-zinc-700">
        <ArrowLeft size={16} aria-hidden="true" />
      </span>
      <span className="[overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">{label}</span>
    </Link>
  );
}
