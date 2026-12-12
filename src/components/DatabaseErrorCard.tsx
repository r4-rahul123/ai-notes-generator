import Link from "next/link";
import { AlertTriangle, ArrowLeft, Database } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DatabaseErrorCardProps {
  title?: string;
  backHref?: string;
  backLabel?: string;
}

/**
 * Clean fallback view rendered when MongoDB cannot be reached during SSR.
 */
export default function DatabaseErrorCard({
  title = "Database Connection Unavailable",
  backHref = "/",
  backLabel = "Back to Home",
}: DatabaseErrorCardProps) {
  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full rounded-2xl border border-stone-200/90 dark:border-[#252836] bg-white dark:bg-[#13151C] p-7 text-center shadow-xs space-y-4">
        <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-white">
            {title}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Could not connect to MongoDB right now. Verify that your MongoDB Atlas cluster is active (not paused/deleted) or that your local MongoDB server is running and{" "}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-stone-100 dark:bg-[#1A1D27] text-zinc-800 dark:text-zinc-200">
              MONGODB_URI
            </code>{" "}
            in{" "}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-stone-100 dark:bg-[#1A1D27] text-zinc-800 dark:text-zinc-200">
              .env.local
            </code>{" "}
            is valid.
          </p>
        </div>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={backHref}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "gap-1.5 dark:border-[#252836] dark:bg-[#1A1D27]"
            )}
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
          <Link
            href="/generate"
            className={cn(
              buttonVariants(),
              "gap-1.5 bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white"
            )}
          >
            <Database className="h-4 w-4" />
            Go to Studio
          </Link>
        </div>
      </div>
    </div>
  );
}
