"use client";
import * as React from "react";
import { useState } from "react";
import { Database, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConnectionDialog } from "@/components/dialogs/ConnectionDialog";

export function Welcome() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
        <Database size={32} className="text-primary" />
      </div>
      <div>
        <h2 className="text-lg font-semibold text-foreground">ZDB Client</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Connect to MySQL, PostgreSQL, SQLite, Redis and more
        </p>
      </div>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus size={14} />
        New Connection
      </Button>
      <ConnectionDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
