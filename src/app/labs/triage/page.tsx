"use client";

/**
 * Labs Triage Page
 *
 * A simple UI for demonstrating the GitHub Issue Triage Agent
 * powered by Composio Tool Router.
 *
 * This is Labs/Eval code - not part of the main product.
 */

import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type TriageStatus =
  | "idle"
  | "searching"
  | "auth_required"
  | "duplicate_found"
  | "created"
  | "error";

interface TriageResult {
  status: TriageStatus;
  issueUrl?: string;
  authUrl?: string;
  actionLog: string[];
  error?: string;
}

export default function LabsTriagePage() {
  const [repo, setRepo] = useState("");
  const [title, setTitle] = useState("");
  const [bugReport, setBugReport] = useState("");
  const [userId, setUserId] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<TriageResult | null>(null);

  const runTriage = useCallback(async () => {
    if (!repo || !title || !bugReport || !userId) {
      setResult({
        status: "error",
        actionLog: ["Please fill in all fields"],
        error: "Missing required fields",
      });
      return;
    }

    setIsLoading(true);
    setResult({ status: "searching", actionLog: ["Starting triage..."] });

    try {
      const response = await fetch("/api/labs/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, title, bugReport, userId }),
      });

      const data: TriageResult = await response.json();
      setResult(data);
    } catch (error) {
      setResult({
        status: "error",
        actionLog: [`Request failed: ${error}`],
        error: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsLoading(false);
    }
  }, [repo, title, bugReport, userId]);

  const getStatusColor = (status: TriageStatus) => {
    switch (status) {
      case "idle":
        return "text-muted-foreground";
      case "searching":
        return "text-blue-500";
      case "auth_required":
        return "text-yellow-500";
      case "duplicate_found":
        return "text-orange-500";
      case "created":
        return "text-green-500";
      case "error":
        return "text-red-500";
      default:
        return "text-muted-foreground";
    }
  };

  const getStatusLabel = (status: TriageStatus) => {
    switch (status) {
      case "idle":
        return "Ready";
      case "searching":
        return "Searching...";
      case "auth_required":
        return "Auth Required";
      case "duplicate_found":
        return "Duplicate Found";
      case "created":
        return "Issue Created";
      case "error":
        return "Error";
      default:
        return status;
    }
  };

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="rounded bg-yellow-500/10 px-2 py-0.5 text-xs font-medium text-yellow-600">
              Labs
            </span>
            <span className="rounded bg-purple-500/10 px-2 py-0.5 text-xs font-medium text-purple-600">
              Eval
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            GitHub Issue Triage Agent
          </h1>
          <p className="text-muted-foreground">
            Powered by Composio Tool Router. This agent searches for duplicate
            issues, comments on matches, or creates new issues with the
            &quot;triage&quot; label.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Input Form */}
          <Card>
            <CardHeader>
              <CardTitle>Bug Report</CardTitle>
              <CardDescription>
                Enter the repository and bug details to triage
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="userId">User ID</Label>
                <Input
                  id="userId"
                  placeholder="your-email@example.com"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  Used for Composio session scoping
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="repo">Repository</Label>
                <Input
                  id="repo"
                  placeholder="owner/repo"
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  Format: owner/repo (e.g., facebook/react)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Issue Title</Label>
                <Input
                  id="title"
                  placeholder="Brief description of the bug"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bugReport">Bug Report</Label>
                <Textarea
                  id="bugReport"
                  placeholder="Detailed description of the bug, steps to reproduce, expected vs actual behavior..."
                  className="min-h-[150px]"
                  value={bugReport}
                  onChange={(e) => setBugReport(e.target.value)}
                  disabled={isLoading}
                />
              </div>

              <Button
                onClick={runTriage}
                disabled={isLoading || !repo || !title || !bugReport || !userId}
                className="w-full"
              >
                {isLoading ? "Running Triage..." : "Run Triage"}
              </Button>
            </CardContent>
          </Card>

          {/* Output Panel */}
          <Card>
            <CardHeader>
              <CardTitle>Output</CardTitle>
              <CardDescription>Triage results and action log</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Status */}
              <div className="space-y-2">
                <Label>Status</Label>
                <div
                  className={`flex items-center gap-2 text-sm font-medium ${getStatusColor(result?.status || "idle")}`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      result?.status === "searching"
                        ? "animate-pulse bg-blue-500"
                        : result?.status === "auth_required"
                          ? "bg-yellow-500"
                          : result?.status === "duplicate_found"
                            ? "bg-orange-500"
                            : result?.status === "created"
                              ? "bg-green-500"
                              : result?.status === "error"
                                ? "bg-red-500"
                                : "bg-muted-foreground"
                    }`}
                  />
                  {getStatusLabel(result?.status || "idle")}
                </div>
              </div>

              {/* Auth URL */}
              {result?.status === "auth_required" && result.authUrl && (
                <div className="space-y-2">
                  <Label>Authentication Required</Label>
                  <p className="text-sm text-muted-foreground">
                    GitHub is not connected. Click below to authenticate:
                  </p>
                  <a
                    href={result.authUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block"
                  >
                    <Button variant="outline" size="sm">
                      Connect GitHub
                    </Button>
                  </a>
                </div>
              )}

              {/* Issue URL */}
              {result?.issueUrl && (
                <div className="space-y-2">
                  <Label>Issue URL</Label>
                  <a
                    href={result.issueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate text-sm text-blue-500 underline hover:text-blue-600"
                  >
                    {result.issueUrl}
                  </a>
                </div>
              )}

              {/* Error */}
              {result?.error && (
                <div className="space-y-2">
                  <Label className="text-red-500">Error</Label>
                  <p className="text-sm text-red-500">{result.error}</p>
                </div>
              )}

              {/* Action Log */}
              <div className="space-y-2">
                <Label>Action Log</Label>
                <div className="h-[200px] overflow-y-auto rounded-md border bg-muted/50 p-3">
                  {result?.actionLog && result.actionLog.length > 0 ? (
                    <ul className="space-y-1 font-mono text-xs">
                      {result.actionLog.map((log, index) => (
                        <li key={index} className="text-muted-foreground">
                          {log}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No actions yet. Click &quot;Run Triage&quot; to start.
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          This is experimental Labs/Eval code demonstrating Composio Tool Router
          integration. Not intended for production use.
        </p>
      </div>
    </div>
  );
}
