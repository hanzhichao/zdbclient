"use client";
import * as React from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { Toolbar } from "@/components/toolbar/Toolbar";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { Welcome } from "@/components/content/Welcome";
import { TableList } from "@/components/content/TableList";
import { TableViewer } from "@/components/content/TableViewer";
import { QueryEditor } from "@/components/content/QueryEditor";
import { useSessionStore } from "@/stores/session";

function ContentArea() {
  const { currentView } = useSessionStore();

  switch (currentView.type) {
    case "welcome":
      return <Welcome />;
    case "table-list":
      return (
        <TableList
          connectionId={currentView.connectionId}
          database={currentView.database}
        />
      );
    case "table-data":
      return (
        <TableViewer
          connectionId={currentView.connectionId}
          database={currentView.database}
          table={currentView.table}
        />
      );
    case "query-editor":
      return (
        <QueryEditor
          connectionId={currentView.connectionId}
          database={currentView.database}
        />
      );
    default:
      return <Welcome />;
  }
}

export function AppShell() {
  return (
    <TooltipProvider delayDuration={400}>
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-background">
        <Toolbar />
        <div className="flex-1 overflow-hidden">
          <ResizablePanelGroup
            orientation="horizontal"
            defaultLayout={{ sidebar: 22, content: 78 }}
          >
            <ResizablePanel id="sidebar" minSize={140} maxSize={480}>
              <Sidebar />
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel id="content" minSize={200}>
              <div className="h-full overflow-hidden">
                <ContentArea />
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>
    </TooltipProvider>
  );
}
