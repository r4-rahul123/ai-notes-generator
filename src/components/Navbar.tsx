import Link from "next/link";
import { UserButton, SignInButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BrandLogo, BRAND_NAME } from "@/components/BrandLogo";
import { MobileNavMenu } from "@/components/MobileNavMenu";
import { Plus } from "lucide-react";

export default async function Navbar() {
  const { userId } = await auth();

  return (
    <nav className="no-print border-b border-stone-200/90 dark:border-[#252836] bg-[#FAF9F6]/85 dark:bg-[#0B0C10]/85 backdrop-blur-md sticky top-0 z-40 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center gap-4">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="group inline-flex items-center focus:outline-none"
              aria-label={`${BRAND_NAME} Home`}
            >
              <BrandLogo
                iconSize={34}
                className="transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </Link>

            <div className="hidden md:flex items-center gap-1">
              <Link
                href="/#features"
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-[#171A23] transition-colors"
              >
                Features
              </Link>
              <Link
                href="/#workflow"
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-[#171A23] transition-colors"
              >
                How It Works
              </Link>
              <Link
                href="/pricing"
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-[#171A23] transition-colors"
              >
                Pricing
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            {userId ? (
              <>
                <Link
                  href="/generate"
                  className={cn(
                    buttonVariants({ variant: "ghost" }),
                    "hidden md:inline-flex gap-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-stone-200/60 dark:hover:bg-[#171A23]"
                  )}
                >
                  <Plus className="h-4 w-4" />
                  Generate
                </Link>
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ variant: "ghost" }),
                    "hidden sm:inline-flex text-zinc-700 dark:text-zinc-200 hover:bg-stone-200/60 dark:hover:bg-[#171A23]"
                  )}
                >
                  Dashboard
                </Link>
                <Link
                  href="/pricing"
                  className={cn(
                    buttonVariants({ variant: "secondary" }),
                    "hidden md:inline-flex bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400 font-semibold"
                  )}
                >
                  Buy Credits
                </Link>
                <Link
                  href="/generate"
                  className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 hover:bg-teal-800 dark:hover:bg-teal-400 transition-colors"
                  aria-label="Create study note"
                  title="Create study note"
                >
                  <Plus className="h-4 w-4" />
                </Link>
                <div className="flex items-center">
                  <UserButton />
                </div>
              </>
            ) : (
              <>
                <SignInButton mode="modal">
                  <Button className="bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400 font-semibold px-3.5 sm:px-4 h-9 sm:h-10 text-xs sm:text-sm">
                    Sign In
                  </Button>
                </SignInButton>
              </>
            )}
            <MobileNavMenu isSignedIn={Boolean(userId)} />
          </div>
        </div>
      </div>
    </nav>
  );
}
