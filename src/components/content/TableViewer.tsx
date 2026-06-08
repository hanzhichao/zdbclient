"use client";
import * as React from "react";
import { useEffect, useState, useCallback } from "react";
import {
  RefreshCw,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Table2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { dbQuery } from "@/lib/tauri-commands";
import type { QueryResult } from "@/lib/types";
import { useConnectionsStore } from "@/stores/connections";

interface Props {
  connectionId: string;
  database: string;
  table: string;
}

const PAGE_SIZE = 100;

function escapeIdentifier(name: string, dbType: string): string {
  if (dbType === "postgresql") return `"${name}"`;
  if (dbType === "sqlite") return `"${name}"`;
  return `\`${name}\``;
}

export function TableViewer({ connectionId, database, table }: Props) {
  const { getById } = useConnectionsStore();
  const conn = getById(connectionId);
  const dbType = conn?.type ?? "mysql";

  const [result, setResult] = useState<QueryResult | null>(null);
  const [totalRows, setTotalRows] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const q = useCallback(
    (ident: string) => escapeIdentifier(ident, dbType),
    [dbType],
  );

  const buildSelectSql = useCallback(
    (p: number) => {
      const offset = p * PAGE_SIZE;
      if (dbType === "postgresql") {
        return `SELECT * FROM ${q(table)} LIMIT ${PAGE_SIZE} OFFSET ${offset}`;
      }
      if (dbType === "sqlite") {
        return `SELECT * FROM ${q(table)} LIMIT ${PAGE_SIZE} OFFSET ${offset}`;
      }
      return `SELECT * FROM ${q(database)}.${q(table)} LIMIT ${PAGE_SIZE} OFFSET ${offset}`;
    },
    [dbType, database, table, q],
  );

  const buildCountSql = useCallback(() => {
    if (dbType === "postgresql") return `SELECT COUNT(*) FROM ${q(table)}`;
    if (dbType === "sqlite") return `SELECT COUNT(*) FROM ${q(table)}`;
    return `SELECT COUNT(*) FROM ${q(database)}.${q(table)}`;
  }, [dbType, database, table, q]);

  const loadPage = useCallback(
    async (p: number) => {
      setLoading(true);
      setError(null);
      try {
        const sql = buildSelectSql(p);
        const data = await dbQuery(connectionId, sql, database || undefined);
        setResult(data);
        setPage(p);

        if (totalRows === null) {
          try {
            const countResult = await dbQuery(connectionId, buildCountSql(), database || undefined);
            const count = countResult.rows[0]?.[0];
            setTotalRows(count != null ? Number(count) : null);
          } catch {
            // ignore count errors
          }
        }
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    },
    [connectionId, database, buildSelectSql, buildCountSql, totalRows],
  );

  useEffect(() => {
    setPage(0);
    setTotalRows(null);
    setResult(null);
    loadPage(0);
  }, [connectionId, database, table]);

  const totalPages = totalRows != null ? Math.ceil(totalRows / PAGE_SIZE) : null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <Table2 size={14} className="text-green-600" />
          <span className="text-sm font-medium">{database && `${database}.`}{table}</span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => loadPage(page)} disabled={loading}>
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      </div>

      {/* Data grid */}
      <div className="flex-1 overflow-auto">
        {loading && !result && (
          <div className="flex items-center justify-center h-32 gap-2">
            <Loader2 size={16} className="animate-spin text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Loading...</span>
          </div>
        )}

        {error && (
          <div className="m-4 rounded p-3 bg-red-50 text-red-700 text-sm">{error}</div>
        )}

        {result && (
          <table className="w-full text-xs border-separate border-spacing-0">
            <thead className="sticky top-0 bg-muted/90 backdrop-blur-sm">
              <tr>
                <th className="px-2 py-1.5 text-left font-medium text-muted-foreground border-b border-r border-border w-8 bg-muted/90">#</th>
                {result.columns.map((col) => (
                  <th
                    key={col}
                    className="px-3 py-1.5 text-left font-medium text-muted-foreground border-b border-r border-border bg-muted/90 whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row, ri) => (
                <tr key={ri} className="hover:bg-accent/30 transition-colors">
                  <td className="px-2 py-1 text-muted-foreground border-b border-r border-border/50 text-center">
                    {page * PAGE_SIZE + ri + 1}
                  </td>
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className="px-3 py-1 border-b border-r border-border/50 whitespace-nowrap max-w-[300px] truncate"
                    >
                      {cell === null ? (
                        <span className="text-muted-foreground italic">NULL</span>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination / status bar */}
      <div className="shrink-0 flex items-center gap-2 px-3 py-1 border-t border-border bg-muted/40">
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={page === 0 || loading}
          onClick={() => loadPage(0)}
        >
          <ChevronFirst size={13} />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={page === 0 || loading}
          onClick={() => loadPage(page - 1)}
        >
          <ChevronLeft size={13} />
        </Button>
        <span className="text-xs text-muted-foreground">
          Page {page + 1}{totalPages ? ` / ${totalPages}` : ""}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={
            loading ||
            (totalPages != null && page >= totalPages - 1) ||
            (result != null && result.rows.length < PAGE_SIZE)
          }
          onClick={() => loadPage(page + 1)}
        >
          <ChevronRight size={13} />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={loading || totalPages == null || page >= totalPages - 1}
          onClick={() => totalPages && loadPage(totalPages - 1)}
        >
          <ChevronLast size={13} />
        </Button>
        <div className="flex-1" />
        <span className="text-xs text-muted-foreground">
          {result?.rows.length ?? 0} rows
          {totalRows != null ? ` of ${totalRows.toLocaleString()} total` : ""}
          {result?.execution_time_ms != null ? ` · ${result.execution_time_ms}ms` : ""}
        </span>
        {loading && <Loader2 size={11} className="animate-spin text-muted-foreground" />}
      </div>
    </div>
  );
}
