"use client";

import { useState } from "react";

type TriageResponse = {
  status: "created" | "duplicate_found" | "auth_required" | "error";
  issueUrl?: string;
  authUrl?: string;
  log?: string[];
};

export default function LabsTriagePage() {
  const [repo, setRepo] = useState("");
  const [title, setTitle] = useState("");
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TriageResponse | null>(null);
  const [localStatus, setLocalStatus] = useState("Idle");

  const handleSubmit = async () => {
    setLoading(true);
    setLocalStatus("Searching for duplicates...");
    setResult(null);

    try {
      const response = await fetch("/api/labs/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, title, report }),
      });

      if (!response.ok) {
        const errorBody = await response.json();
        setResult({
          status: "error",
          log: [errorBody?.error ?? "Request failed"],
        });
        setLocalStatus("Error");
        return;
      }

      const data = (await response.json()) as TriageResponse;
      setResult(data);
      setLocalStatus(formatStatus(data.status));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setResult({ status: "error", log: [message] });
      setLocalStatus("Error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Labs / Eval Harness
        </p>
        <h1 className="text-3xl font-semibold text-slate-900">
          GitHub Issue Triage
        </h1>
        <p className="text-sm text-slate-600">
          Tool Router powered demo for searching, annotating, and creating
          issues.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4">
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Repository (owner/repo)
            <input
              className="rounded-md border border-slate-200 px-3 py-2 text-sm"
              placeholder="octocat/hello-world"
              value={repo}
              onChange={(event) => setRepo(event.target.value)}
            />
          </label>

          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Issue title
            <input
              className="rounded-md border border-slate-200 px-3 py-2 text-sm"
              placeholder="Widget crashes when saving"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>

          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Bug report
            <textarea
              className="min-h-[140px] rounded-md border border-slate-200 px-3 py-2 text-sm"
              placeholder="Describe the steps to reproduce, expected behavior, and actual behavior."
              value={report}
              onChange={(event) => setReport(event.target.value)}
            />
          </label>

          <button
            className="inline-flex w-fit items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={loading || !repo || !title || !report}
            onClick={handleSubmit}
            type="button"
          >
            {loading ? "Running..." : "Run triage"}
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-sm font-semibold text-slate-700">Output</h2>
        <div className="mt-4 grid gap-3 text-sm text-slate-700">
          <div>
            <span className="font-semibold text-slate-900">Status:</span>{" "}
            {localStatus}
          </div>

          {result?.authUrl && (
            <div>
              <span className="font-semibold text-slate-900">Auth:</span>{" "}
              <a
                className="text-blue-600 underline"
                href={result.authUrl}
                rel="noreferrer"
                target="_blank"
              >
                Connect GitHub
              </a>
            </div>
          )}

          {result?.issueUrl && (
            <div>
              <span className="font-semibold text-slate-900">Issue:</span>{" "}
              <a
                className="text-blue-600 underline"
                href={result.issueUrl}
                rel="noreferrer"
                target="_blank"
              >
                {result.issueUrl}
              </a>
            </div>
          )}

          <div>
            <span className="font-semibold text-slate-900">Action log:</span>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">
              {result?.log?.length
                ? result.log.map((entry) => <li key={entry}>{entry}</li>)
                : [<li key="idle">Waiting for a run.</li>]}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

function formatStatus(status: TriageResponse["status"]) {
  switch (status) {
    case "created":
      return "Created";
    case "duplicate_found":
      return "Duplicate found";
    case "auth_required":
      return "Auth required";
    default:
      return "Error";
  }
}
