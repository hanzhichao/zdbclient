"use client";
import * as React from "react";
import { useState } from "react";
import {
  Plus,
  FileText,
} from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ConnectionDialog } from "@/components/dialogs/ConnectionDialog";
import { useSessionStore } from "@/stores/session";
import { useConnectionsStore } from "@/stores/connections";

export function Toolbar() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { currentView, setCurrentView } = useSessionStore();
  const { connections } = useConnectionsStore();

  const handleNewQuery = () => {
    if (currentView.type !== "welcome" && "connectionId" in currentView) {
      setCurrentView({
        type: "query-editor",
        connectionId: currentView.connectionId,
        database: "database" in currentView ? currentView.database : "",
      });
    } else if (connections.length > 0) {
      setCurrentView({
        type: "query-editor",
        connectionId: connections[0].id,
        database: "",
      });
    }
  };

  return (
    <div className="flex items-center gap-1 px-2 h-9 border-b border-border bg-background shrink-0 select-none">
      {/* Logo */}
      <div className="flex items-center gap-1.5 mr-2">
        <Image
          src="/logo-icon.svg"
          alt="ZDB Client"
          width={22}
          height={22}
          priority
        />
        <span className="text-xs font-bold text-foreground tracking-tight hidden sm:inline">
          ZDB<span className="font-normal text-muted-foreground"> Client</span>
        </span>
      </div>

      <Separator orientation="vertical" className="h-5 mx-0.5" />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDialogOpen(true)}
          >
            <Plus size={15} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>New Connection</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleNewQuery}
          >
            <FileText size={15} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>New Query</TooltipContent>
      </Tooltip>

      <div className="flex-1" />

      <ConnectionDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
