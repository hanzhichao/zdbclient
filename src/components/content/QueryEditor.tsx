"use client";
import * as React from "react";
import { useState, useCallback, useRef } from "react";
import { Play, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { dbQuery } from "@/lib/tauri-commands";
import type { QueryResult } from "@/lib/types";

interface Props {
  connectionId: string;
  database: string;
}

export function QueryEditor({ connectionId, database }: Props) {
  const [sql, setSql] = useState("SELECT 1");
  const [result, setResult] = useState<QueryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const runQuery = useCallback(async () => {
    const query = sql.trim();
    if (!query) return;
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const res = await dbQuery(connectionId, query, database || undefined);
      setResult(res);
    } catch (e) {
      setError(String(e));
    } finally {
      setRunning(false);
    }
  }, [sql, connectionId, database]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      runQuery();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border shrink-0">
        <span className="text-sm font-medium">Query Editor</span>
        {database && (
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
            {database}
          </span>
        )}
      </div>

      {/* Editor area */}
      <div className="flex flex-col gap-2 p-3 border-b border-border shrink-0">
        <Textarea
          ref={textareaRef}
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          onKeyDown={handleKeyDown}
          className="font-mono text-xs h-28 resize-none"
          placeholder="SELECT * FROM table_name;"
          spellCheck={false}
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">⌘↵ to run</span>
          <Button size="sm" onClick={runQuery} disabled={running}>
            {running ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Play size={13} />
            )}
            Run Query
          </Button>
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-auto">
        {error && (
          <div className="m-4 flex items-start gap-2 rounded p-3 bg-red-50 text-red-700">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span className="text-sm">{error}</span>
          </div>
        )}

        {result && result.columns.length > 0 && (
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
                    {ri + 1}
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

        {result && result.columns.length === 0 && (
          <div className="flex items-center gap-2 m-4 text-green-700">
            <CheckCircle2 size={14} />
            <span className="text-sm">
              Query executed successfully.{" "}
              {result.rows_affected != null ? `${result.rows_affected} row(s) affected.` : ""}
            </span>
          </div>
        )}
      </div>

      {/* Status bar */}
      {result && (
        <div className="shrink-0 px-3 py-1 border-t border-border bg-muted/40 text-xs text-muted-foreground">
          {result.columns.length > 0
            ? `${result.rows.length} rows`
            : result.rows_affected != null
            ? `${result.rows_affected} affected`
            : "OK"}
          {" · "}
          {result.execution_time_ms}ms
        </div>
      )}
    </div>
  );
}
