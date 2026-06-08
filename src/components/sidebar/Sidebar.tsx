"use client";
import * as React from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ConnectionTree } from "./ConnectionTree";

export function Sidebar() {
  return (
    <div className="flex flex-col h-full bg-sidebar border-r border-sidebar-border">
      <ConnectionTree />
    </div>
  );
}
