"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  return (
    <form action="/auth/signout" method="post">
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        icon={<LogOut className="size-3.5" />}
      >
        Sign out
      </Button>
    </form>
  );
}
