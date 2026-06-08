"use client";
import * as React from "react";
import { useEffect, useState } from "react";
import { RefreshCw, Table2, Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dbListTables } from "@/lib/tauri-commands";
import { useSessionStore } from "@/stores/session";
import type { TableInfo } from "@/lib/types";

interface Props {
  connectionId: string;
  database: string;
}

export function TableList({ connectionId, database }: Props) {
  const session = useSessionStore();
  const key = `${connectionId}:${database}`;
  const tables = session.tables.get(key);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await dbListTables(connectionId, database);
      session.setTables(connectionId, database, result);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!tables) load();
  }, [connectionId, database]);

  const openTable = (table: TableInfo) => {
    session.setCurrentView({
      type: "table-data",
      connectionId,
      database,
      table: table.name,
    });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{database}</span>
          <span className="text-xs text-muted-foreground">
            {tables ? `${tables.length} object${tables.length !== 1 ? "s" : ""}` : ""}
          </span>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={load} disabled={loading}>
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
        </Button>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {loading && !tables && (
          <div className="flex items-center justify-center h-32 gap-2">
            <Loader2 size={16} className="animate-spin text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Loading...</span>
          </div>
        )}

        {error && (
          <div className="m-4 rounded p-3 bg-red-50 text-red-700 text-sm">{error}</div>
        )}

        {tables && tables.length === 0 && (
          <div className="flex items-center justify-center h-32">
            <p className="text-sm text-muted-foreground">No tables found</p>
          </div>
        )}

        {tables && tables.length > 0 && (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-muted/80 backdrop-blur-sm border-b border-border">
              <tr>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-8">#</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Name</th>
                <th className="text-right px-3 py-2 font-medium text-muted-foreground">Rows</th>
                <th className="text-right px-3 py-2 font-medium text-muted-foreground">Size</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Engine</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Created</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Modified</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Collation</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Comment</th>
              </tr>
            </thead>
            <tbody>
              {tables.map((tbl, idx) => (
                <tr
                  key={tbl.name}
                  className="border-b border-border/50 hover:bg-accent/40 cursor-pointer transition-colors"
                  onDoubleClick={() => openTable(tbl)}
                  onClick={() => openTable(tbl)}
                >
                  <td className="px-3 py-1.5 text-muted-foreground">{idx + 1}</td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-1.5">
                      {tbl.table_type === "VIEW" ? (
                        <Eye size={11} className="text-purple-500 shrink-0" />
                      ) : (
                        <Table2 size={11} className="text-green-600 shrink-0" />
                      )}
                      <span className="font-medium">{tbl.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-1.5 text-right text-muted-foreground">
                    {tbl.rows != null ? tbl.rows.toLocaleString() : "-"}
                  </td>
                  <td className="px-3 py-1.5 text-right text-muted-foreground">
                    {tbl.size ?? "-"}
                  </td>
                  <td className="px-3 py-1.5 text-muted-foreground">{tbl.engine ?? "-"}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">
                    {tbl.created_at ? tbl.created_at.split("T")[0] : "-"}
                  </td>
                  <td className="px-3 py-1.5 text-muted-foreground">
                    {tbl.updated_at ? tbl.updated_at.split("T")[0] : "-"}
                  </td>
                  <td className="px-3 py-1.5 text-muted-foreground text-xs">
                    {tbl.collation ?? "-"}
                  </td>
                  <td className="px-3 py-1.5 text-muted-foreground max-w-[200px] truncate">
                    {tbl.comment ?? ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Status bar */}
      {tables && (
        <div className="shrink-0 px-3 py-1 border-t border-border bg-muted/40 text-xs text-muted-foreground">
          {tables.length} table{tables.length !== 1 ? "s" : ""}
        </div>
      )}
    </div>
  );
}
