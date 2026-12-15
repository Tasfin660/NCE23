"use client";

import { ArrowRightFromSquare } from "@gravity-ui/icons";
import { Button, buttonVariants, Separator } from "@heroui/react";
import { signOut } from "next-auth/react";
import { default as Link, default as NextLink } from "next/link";
import Logo from "../logo";
import { ThemeToggle } from "../theme-toggle";

export function AdminHeader() {
  return (
    <header className="bg-surface flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
      <Link
        className="flex shrink-0 items-center gap-x-1.5 text-sm font-semibold"
        href="/admin"
      >
        <Logo className="size-4" />
        NCE Admin
      </Link>

      <div className="flex min-w-0 items-center gap-4">
        <ThemeToggle />
        <NextLink
          href="/"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Home
        </NextLink>
        <Separator orientation="vertical" className="my-auto h-6" />
        <Button
          size="sm"
          variant="ghost"
          onPress={() => void signOut({ callbackUrl: "/admin/login" })}
        >
          <ArrowRightFromSquare aria-hidden />
          <p className="hidden sm:inline">Sign out</p>
        </Button>
      </div>
    </header>
  );
}
