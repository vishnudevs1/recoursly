"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import {
  addEvidence,
  regenerateDisputeTexts,
  removeEvidence,
  saveDisputeTexts,
} from "@/app/dispute/actions";
import { FieldError } from "@/components/field-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DISPUTES } from "@/config/disputes";
import type { EvidenceFile } from "@/lib/disputes/types";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  institutionName: string;
  letter: string;
  summary: string;
  letterSource: "ai" | "template" | null;
  evidence: EvidenceFile[];
  termsSourceTitle: string | null;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function fileFingerprint(file: File): Promise<string | null> {
  try {
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}

function CopyButton({ text, label = "Copy text" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {copied ? "Copied" : label}
    </Button>
  );
}

export function DisputeView({
  id,
  institutionName,
  letter,
  summary,
  letterSource,
  evidence,
  termsSourceTitle,
}: Props) {
  const router = useRouter();
  const [nextLetter, setNextLetter] = useState(letter);
  const [nextSummary, setNextSummary] = useState(summary);
  const [saveState, setSaveState] = useState<{ kind: "ok" | "error" | "idle"; message: string }>({
    kind: "idle",
    message: "",
  });
  const [rewriteNote, setRewriteNote] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [uploadPending, startUpload] = useTransition();
  const [uploadState, setUploadState] = useState<{
    kind: "ok" | "error" | "idle";
    message: string;
  }>({
    kind: "idle",
    message: "",
  });
  const [uploadErrors, setUploadErrors] = useState<Record<string, string[] | undefined>>({});
  const [removingPath, setRemovingPath] = useState<string | null>(null);

  // Pick up fresh text after a rewrite or a page refresh.
  const [lastServer, setLastServer] = useState({ letter, summary });
  if (lastServer.letter !== letter || lastServer.summary !== summary) {
    setLastServer({ letter, summary });
    setNextLetter(letter);
    setNextSummary(summary);
  }

  const enclosures = evidence.length
    ? [
        "Enclosures:",
        ...evidence.map(
          (file, index) => `${index + 1}. ${file.name}${file.note ? `: ${file.note}` : ""}`,
        ),
      ].join("\n")
    : "";
  const letterForSending = enclosures
    ? `${nextLetter.trimEnd()}\n\n${enclosures}`
    : nextLetter.trimEnd();
  const dirty = nextLetter !== letter || nextSummary !== summary;

  function save() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("letter", nextLetter);
      formData.set("summary", nextSummary);
      const result = await saveDisputeTexts(formData);
      setSaveState({
        kind: result.status === "success" ? "ok" : "error",
        message: result.message ?? (result.status === "success" ? "Saved." : "Not saved."),
      });
      if (result.status === "success") router.refresh();
    });
  }

  function rewrite() {
    setRewriteNote(null);
    startTransition(async () => {
      const result = await regenerateDisputeTexts(id);
      setRewriteNote(result.message ?? null);
      if (result.status === "success") router.refresh();
    });
  }

  function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement | null;
    const file = fileInput?.files?.[0];
    if (!file) {
      setUploadErrors({ file: ["Choose a file to upload."] });
      return;
    }
    setUploadErrors({});
    setUploadState({ kind: "idle", message: "" });
    startUpload(async () => {
      const formData = new FormData(form);
      formData.set("id", id);
      const sha256 = await fileFingerprint(file);
      if (sha256) formData.set("sha256", sha256);
      const result = await addEvidence(formData);
      if (result.status === "error") {
        setUploadErrors(result.fieldErrors ?? {});
        setUploadState({ kind: "error", message: result.message ?? "The upload didn't work." });
        return;
      }
      form.reset();
      setUploadState({ kind: "ok", message: result.message ?? "File attached." });
      router.refresh();
    });
  }

  function remove(path: string) {
    setRemovingPath(path);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("path", path);
      const result = await removeEvidence(formData);
      setRemovingPath(null);
      if (result.status === "error") {
        setUploadState({ kind: "error", message: result.message ?? "Couldn't remove the file." });
      } else {
        router.refresh();
      }
    });
  }

  const busy = pending || uploadPending;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-md">
            <h2 className="font-heading text-xl font-bold">
              1. The dispute letter to {institutionName}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {letterSource === "ai"
                ? "Written from your answers and the bank's quotes. Edit it freely before you send it."
                : "Written from your own words and the bank's quotes. Edit it freely before you send it."}
              {!termsSourceTitle
                ? " This bank's terms aren't verified on Recoursly yet, so the letter doesn't quote them."
                : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={letterForSending} />
            <a
              href={`/dispute/${id}/pdf?kind=letter`}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Download className="size-4" aria-hidden />
              Download PDF
            </a>
          </div>
        </div>

        <Textarea
          aria-label="Dispute letter"
          value={nextLetter}
          onChange={(event) => setNextLetter(event.target.value)}
          rows={22}
          maxLength={12000}
          className="mt-4 min-h-[28rem] bg-card font-mono text-[13px] leading-relaxed"
        />

        {enclosures ? (
          <div className="mt-3 rounded-xl border border-dashed bg-muted/40 p-3">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Added to the end of the letter and the PDF
            </p>
            <pre className="mt-1 font-sans text-sm whitespace-pre-wrap">{enclosures}</pre>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" onClick={save} disabled={busy || !dirty}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Save className="size-4" aria-hidden />
            )}
            {dirty ? "Save changes" : "Saved"}
          </Button>
          <Button type="button" variant="outline" onClick={rewrite} disabled={busy}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="size-4" aria-hidden />
            )}
            Rewrite from my answers
          </Button>
          {saveState.kind !== "idle" ? (
            <span
              className={cn(
                "text-sm",
                saveState.kind === "ok" ? "text-emerald-700" : "text-destructive",
              )}
              role="status"
            >
              {saveState.message}
            </span>
          ) : null}
          {rewriteNote ? (
            <span className="text-sm text-muted-foreground" role="status">
              {rewriteNote}
            </span>
          ) : null}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-md">
            <h2 className="font-heading text-xl font-bold">2. Evidence uploads</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Screenshots, receipts, order confirmations and your agent&apos;s chat log. Up to{" "}
              {DISPUTES.evidence.maxFiles} files,{" "}
              {Math.round(DISPUTES.evidence.maxFileBytes / 1024 / 1024)} MB each. Files are stored
              privately and only open for you.
            </p>
          </div>
        </div>

        {evidence.length > 0 ? (
          <ul className="mt-4 divide-y rounded-xl border">
            {evidence.map((file, index) => (
              <li key={file.path} className="flex flex-wrap items-center gap-3 p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                  <FileText className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {index + 1}. {file.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {formatBytes(file.size)}
                    {file.note ? ` · ${file.note}` : ""}
                  </p>
                </div>
                <a
                  href={`/dispute/${id}/file?path=${encodeURIComponent(file.path)}`}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <ExternalLink className="size-3.5" aria-hidden />
                  View
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${file.name}`}
                  disabled={busy}
                  onClick={() => remove(file.path)}
                >
                  {removingPath === file.path ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <Trash2 className="size-4" aria-hidden />
                  )}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            No files attached yet.
          </p>
        )}

        {evidence.length < DISPUTES.evidence.maxFiles ? (
          <form
            onSubmit={onUpload}
            className="mt-4 grid gap-3 rounded-xl border bg-muted/30 p-4"
            noValidate
          >
            <div className="grid gap-1.5">
              <Label htmlFor="evidence-file">Add a file</Label>
              <Input
                id="evidence-file"
                name="file"
                type="file"
                accept={Object.keys(DISPUTES.evidence.types)
                  .map((ext) => `.${ext}`)
                  .join(",")}
                className="h-10 bg-card file:mr-3 file:h-7 file:rounded-md file:border-0 file:bg-primary file:px-2.5 file:text-xs file:font-semibold file:text-primary-foreground"
              />
              <FieldError messages={uploadErrors.file} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="evidence-note">
                What does this file show?{" "}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="evidence-note"
                name="note"
                maxLength={160}
                placeholder="For example: chat with my agent showing the wrong size"
                className="h-10 bg-card"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={busy}>
                {uploadPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Upload className="size-4" aria-hidden />
                )}
                Upload
              </Button>
              {uploadState.kind !== "idle" ? (
                <span
                  className={cn(
                    "text-sm",
                    uploadState.kind === "ok" ? "text-emerald-700" : "text-destructive",
                  )}
                  role="status"
                >
                  {uploadState.message}
                </span>
              ) : null}
            </div>
          </form>
        ) : null}
      </section>

      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-md">
            <h2 className="font-heading text-xl font-bold">3. One-page evidence summary</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Attach this to your complaint. It has the transaction details, what happened, a dated
              timeline and the fingerprint of every file.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={nextSummary} label="Copy summary" />
            <a
              href={`/dispute/${id}/pdf?kind=summary`}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Download className="size-4" aria-hidden />
              Download PDF
            </a>
          </div>
        </div>
        <Textarea
          aria-label="Evidence summary"
          value={nextSummary}
          onChange={(event) => setNextSummary(event.target.value)}
          rows={20}
          maxLength={12000}
          className="mt-4 min-h-[24rem] bg-card font-mono text-[13px] leading-relaxed"
        />
      </section>

      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-md">
            <h2 className="font-heading text-xl font-bold">4. Timestamp the evidence on Base</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Lock a fingerprint of your evidence bundle into a public blockchain record so the
              other side can see it hasn&apos;t been changed. No personal data goes on the
              blockchain.
            </p>
          </div>
          <Button type="button" variant="outline" disabled>
            <ShieldCheck className="size-4" aria-hidden />
            Coming in Phase 4
          </Button>
        </div>
      </section>

      <p className="text-center text-xs text-muted-foreground">
        Nothing is sent to {institutionName} by Recoursly. Send the letter yourself through your
        bank&apos;s app, website or complaints channel.
      </p>
    </div>
  );
}
