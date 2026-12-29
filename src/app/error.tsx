"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <h1 className="text-4xl font-extrabold">Something went wrong</h1>
      <p className="mt-3 text-muted-foreground">
        We couldn&apos;t load this page. If you just set the project up, check that the database
        migration and seed have been run (see the README).
      </p>
      <Button size="lg" className="mt-6 h-11 px-5" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
