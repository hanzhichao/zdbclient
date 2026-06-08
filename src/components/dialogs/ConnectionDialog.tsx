"use client";
import * as React from "react";
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useConnectionsStore, makeDefaultConnection } from "@/stores/connections";
import { dbTestConnection } from "@/lib/tauri-commands";
import type { Connection, DbType } from "@/lib/types";
import { DB_LABELS, DB_DEFAULTS } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editId?: string;
}

export function ConnectionDialog({ open, onOpenChange, editId }: Props) {
  const { add, update, getById } = useConnectionsStore();
  const [form, setForm] = useState<Omit<Connection, "id">>(makeDefaultConnection("mysql"));
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (editId) {
        const conn = getById(editId);
        if (conn) {
          const { id, ...rest } = conn;
          setForm(rest);
        }
      } else {
        setForm(makeDefaultConnection("mysql"));
      }
      setTestResult(null);
    }
  }, [open, editId, getById]);

  const set = (key: keyof Omit<Connection, "id">, value: string | number) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleTypeChange = (type: DbType) => {
    const defaults = DB_DEFAULTS[type];
    setForm((f) => ({
      ...f,
      type,
      port: defaults.port,
      username: defaults.username,
    }));
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      await dbTestConnection({ ...form, id: editId ?? "test" });
      setTestResult("success");
    } catch (e) {
      setTestResult(String(e));
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    if (editId) {
      update(editId, form);
    } else {
      add(form);
    }
    onOpenChange(false);
  };

  const isSql = ["mysql", "postgresql"].includes(form.type);
  const isRedis = form.type === "redis";
  const isSqlite = form.type === "sqlite";
  const isMongo = form.type === "mongodb";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editId ? "Edit Connection" : "New Connection"}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>Connection Name</Label>
            <Input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="My Database"
            />
          </div>

          <div className="grid gap-1.5">
            <Label>Database Type</Label>
            <Select value={form.type} onValueChange={(v) => handleTypeChange(v as DbType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(DB_LABELS) as DbType[]).map((t) => (
                  <SelectItem key={t} value={t}>
                    {DB_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isSqlite ? (
            <div className="grid gap-1.5">
              <Label>Database File</Label>
              <Input
                value={form.filename}
                onChange={(e) => set("filename", e.target.value)}
                placeholder="/path/to/database.db"
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2 grid gap-1.5">
                  <Label>Host</Label>
                  <Input
                    value={form.host}
                    onChange={(e) => set("host", e.target.value)}
                    placeholder="localhost"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Port</Label>
                  <Input
                    type="number"
                    value={form.port}
                    onChange={(e) => set("port", Number(e.target.value))}
                  />
                </div>
              </div>

              {!isRedis && (
                <div className="grid gap-1.5">
                  <Label>Username</Label>
                  <Input
                    value={form.username}
                    onChange={(e) => set("username", e.target.value)}
                    placeholder={isMongo ? "admin (optional)" : "root"}
                  />
                </div>
              )}

              <div className="grid gap-1.5">
                <Label>Password</Label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => set("password", e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              {(isSql || isMongo) && (
                <div className="grid gap-1.5">
                  <Label>Database {isMongo ? "(optional)" : "(optional)"}</Label>
                  <Input
                    value={form.database}
                    onChange={(e) => set("database", e.target.value)}
                    placeholder={isMongo ? "admin" : ""}
                  />
                </div>
              )}

              {isRedis && (
                <div className="grid gap-1.5">
                  <Label>DB Index</Label>
                  <Input
                    type="number"
                    value={form.dbIndex}
                    onChange={(e) => set("dbIndex", Number(e.target.value))}
                    placeholder="0"
                  />
                </div>
              )}
            </>
          )}

          {testResult !== null && (
            <div
              className={`rounded px-3 py-2 text-xs ${
                testResult === "success"
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {testResult === "success" ? "Connection successful!" : testResult}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 mt-2">
          <Button variant="outline" size="sm" onClick={handleTest} disabled={testing}>
            {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Test Connection
          </Button>
          <Button size="sm" onClick={handleSave}>
            {editId ? "Save" : "Add Connection"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
