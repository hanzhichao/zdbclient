"use client";
import * as React from "react";
import { useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Database,
  Table2,
  Server,
  HardDrive,
  Plus,
  Loader2,
  Eye,
  AlertCircle,
  Pencil,
  Trash2,
  Unplug,
  RefreshCw,
  Play,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useConnectionsStore } from "@/stores/connections";
import { useSessionStore } from "@/stores/session";
import { dbConnect, dbDisconnect, dbListDatabases, dbListTables } from "@/lib/tauri-commands";
import { DB_COLORS, DB_LABELS } from "@/lib/types";
import type { DbType } from "@/lib/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConnectionDialog } from "@/components/dialogs/ConnectionDialog";

function DbIcon({ type, size = 14 }: { type: DbType; size?: number }) {
  const color = DB_COLORS[type];
  if (type === "sqlite") return <HardDrive size={size} style={{ color }} />;
  if (type === "redis") return <Server size={size} style={{ color }} />;
  return <Database size={size} style={{ color }} />;
}

export function ConnectionTree() {
  const { connections, remove } = useConnectionsStore();
  const session = useSessionStore();
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [dialogOpen, setDialogOpen] = useState(false);

  const handleConnect = async (id: string) => {
    const conn = connections.find((c) => c.id === id);
    if (!conn) return;
    session.setConnecting(id, true);
    try {
      await dbConnect(conn);
      session.setConnected(id, true);
      // auto-expand
      if (!session.expandedConnections.has(id)) {
        session.toggleExpandConnection(id);
      }
      // load databases
      await loadDatabases(id);
    } catch (e) {
      console.error("Connect failed:", e);
    } finally {
      session.setConnecting(id, false);
    }
  };

  const handleDisconnect = async (id: string) => {
    try {
      await dbDisconnect(id);
    } catch {
      // ignore disconnect errors
    }
    session.setConnected(id, false);
    session.removeConnection(id);
    if (session.currentView.type !== "welcome") {
      const view = session.currentView;
      if ("connectionId" in view && view.connectionId === id) {
        session.setCurrentView({ type: "welcome" });
      }
    }
  };

  const loadDatabases = async (id: string) => {
    session.setLoadingDatabases(id, true);
    try {
      const dbs = await dbListDatabases(id);
      session.setDatabases(id, dbs);
    } catch (e) {
      console.error("List databases failed:", e);
    } finally {
      session.setLoadingDatabases(id, false);
    }
  };

  const loadTables = async (connectionId: string, database: string) => {
    const key = `${connectionId}:${database}`;
    session.setLoadingTables(key, true);
    try {
      const tables = await dbListTables(connectionId, database);
      session.setTables(connectionId, database, tables);
    } catch (e) {
      console.error("List tables failed:", e);
    } finally {
      session.setLoadingTables(key, false);
    }
  };

  const handleToggleConnection = async (id: string) => {
    if (!session.connectedIds.has(id)) {
      await handleConnect(id);
    } else {
      session.toggleExpandConnection(id);
    }
  };

  const handleToggleDatabase = async (connectionId: string, database: string) => {
    const key = `${connectionId}:${database}`;
    const conn = connections.find((c) => c.id === connectionId);

    if (!session.expandedDatabases.has(key)) {
      session.toggleExpandDatabase(connectionId, database);
      if (!session.tables.has(key)) {
        await loadTables(connectionId, database);
      }
      // Also update the content view
      if (conn?.type !== "redis") {
        session.setCurrentView({ type: "table-list", connectionId, database });
      }
    } else {
      session.toggleExpandDatabase(connectionId, database);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-sidebar-border">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Connections
        </span>
        <button
          onClick={() => { setEditId(undefined); setDialogOpen(true); }}
          className="h-5 w-5 flex items-center justify-center rounded hover:bg-muted transition-colors"
          title="New Connection"
        >
          <Plus size={13} className="text-muted-foreground" />
        </button>
      </div>

      <div className="flex-1 overflow-auto py-1">
        {connections.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-2 px-4 text-center">
            <Database size={24} className="text-muted-foreground opacity-50" />
            <p className="text-xs text-muted-foreground">No connections yet</p>
            <button
              onClick={() => { setEditId(undefined); setDialogOpen(true); }}
              className="text-xs text-primary hover:underline"
            >
              Add connection
            </button>
          </div>
        )}

        {connections.map((conn) => {
          const isConnected = session.connectedIds.has(conn.id);
          const isConnecting = session.connectingIds.has(conn.id);
          const isExpanded = session.expandedConnections.has(conn.id);
          const dbs = session.databases.get(conn.id) ?? [];
          const loadingDbs = session.loadingDatabases.has(conn.id);

          return (
            <div key={conn.id}>
              {/* Connection row */}
              <DropdownMenu>
                <div className="group flex items-center gap-1 px-2 py-1 hover:bg-muted/60 cursor-pointer select-none">
                  <span
                    className="flex items-center gap-1 flex-1 min-w-0"
                    onClick={() => handleToggleConnection(conn.id)}
                  >
                    <span className="w-3.5 flex-shrink-0 flex items-center justify-center">
                      {isConnecting ? (
                        <Loader2 size={12} className="animate-spin text-muted-foreground" />
                      ) : isConnected && isExpanded ? (
                        <ChevronDown size={12} className="text-muted-foreground" />
                      ) : (
                        <ChevronRight size={12} className="text-muted-foreground" />
                      )}
                    </span>
                    <DbIcon type={conn.type} size={13} />
                    <span className="text-xs ml-1 truncate font-medium">{conn.name}</span>
                    <span
                      className={cn(
                        "ml-1 w-1.5 h-1.5 rounded-full flex-shrink-0",
                        isConnected ? "bg-green-500" : "bg-gray-300",
                      )}
                    />
                  </span>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="opacity-0 group-hover:opacity-100 h-5 w-5 flex items-center justify-center rounded hover:bg-muted transition-all"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-muted-foreground text-xs">···</span>
                    </button>
                  </DropdownMenuTrigger>
                </div>
                <DropdownMenuContent align="start" side="right" sideOffset={4}>
                  {!isConnected ? (
                    <DropdownMenuItem onClick={() => handleConnect(conn.id)}>
                      <Play size={12} /> Connect
                    </DropdownMenuItem>
                  ) : (
                    <>
                      <DropdownMenuItem onClick={() => loadDatabases(conn.id)}>
                        <RefreshCw size={12} /> Refresh
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => {
                        session.setCurrentView({ type: "query-editor", connectionId: conn.id, database: dbs[0] ?? "" });
                      }}>
                        <Play size={12} /> New Query
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => handleDisconnect(conn.id)}>
                        <Unplug size={12} /> Disconnect
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => { setEditId(conn.id); setDialogOpen(true); }}>
                    <Pencil size={12} /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => {
                      if (isConnected) handleDisconnect(conn.id);
                      remove(conn.id);
                    }}
                  >
                    <Trash2 size={12} /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Databases */}
              {isConnected && isExpanded && (
                <div>
                  {loadingDbs && (
                    <div className="flex items-center gap-1.5 px-6 py-1">
                      <Loader2 size={11} className="animate-spin text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Loading...</span>
                    </div>
                  )}
                  {dbs.map((db) => {
                    const dbKey = `${conn.id}:${db}`;
                    const dbExpanded = session.expandedDatabases.has(dbKey);
                    const tables = session.tables.get(dbKey) ?? [];
                    const loadingTbls = session.loadingTables.has(dbKey);
                    const isActiveDb =
                      session.currentView.type !== "welcome" &&
                      "database" in session.currentView &&
                      session.currentView.database === db &&
                      "connectionId" in session.currentView &&
                      session.currentView.connectionId === conn.id;

                    return (
                      <div key={db}>
                        <div
                          className={cn(
                            "flex items-center gap-1 px-2 py-0.5 pl-6 hover:bg-muted/60 cursor-pointer select-none",
                            isActiveDb && "bg-accent",
                          )}
                          onClick={() => handleToggleDatabase(conn.id, db)}
                        >
                          <span className="w-3.5 flex-shrink-0 flex items-center justify-center">
                            {dbExpanded ? (
                              <ChevronDown size={11} className="text-muted-foreground" />
                            ) : (
                              <ChevronRight size={11} className="text-muted-foreground" />
                            )}
                          </span>
                          <Database size={12} className="text-blue-500 flex-shrink-0" />
                          <span className="text-xs ml-1 truncate">{db}</span>
                        </div>

                        {/* Tables */}
                        {dbExpanded && (
                          <div>
                            {loadingTbls && (
                              <div className="flex items-center gap-1.5 px-10 py-0.5">
                                <Loader2 size={10} className="animate-spin text-muted-foreground" />
                                <span className="text-xs text-muted-foreground">Loading...</span>
                              </div>
                            )}
                            {tables.map((tbl) => {
                              const isActiveTable =
                                session.currentView.type === "table-data" &&
                                session.currentView.table === tbl.name &&
                                session.currentView.database === db &&
                                session.currentView.connectionId === conn.id;
                              return (
                                <div
                                  key={tbl.name}
                                  className={cn(
                                    "flex items-center gap-1 px-2 py-0.5 pl-11 hover:bg-muted/60 cursor-pointer select-none",
                                    isActiveTable && "bg-accent",
                                  )}
                                  onDoubleClick={() =>
                                    session.setCurrentView({
                                      type: "table-data",
                                      connectionId: conn.id,
                                      database: db,
                                      table: tbl.name,
                                    })
                                  }
                                  onClick={() =>
                                    session.setCurrentView({
                                      type: "table-data",
                                      connectionId: conn.id,
                                      database: db,
                                      table: tbl.name,
                                    })
                                  }
                                >
                                  {tbl.table_type === "VIEW" ? (
                                    <Eye size={11} className="text-purple-500 flex-shrink-0" />
                                  ) : (
                                    <Table2 size={11} className="text-green-600 flex-shrink-0" />
                                  )}
                                  <span className="text-xs ml-0.5 truncate">{tbl.name}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConnectionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editId={editId}
      />
    </div>
  );
}
