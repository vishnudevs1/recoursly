import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { PolicyForm } from "@/components/admin/policy-form";
import { requireAdmin } from "@/lib/auth";
import { isLlmConfigured } from "@/lib/llm";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function EditPolicyPage({ params }: PageProps<"/admin/policies/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { data: institution, error } = await createAdminClient()
    .from("institutions")
    .select("id, slug, name, type, country, website, logo_url, policy:policies (*)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Could not load the institution: ${error.message}`);
  if (!institution) notFound();
  const { policy, ...details } = institution;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          All policies
        </Link>
        <Link
          href={`/bank/${institution.slug}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4"
        >
          View public page
          <ExternalLink className="size-3.5" aria-hidden />
        </Link>
      </div>
      <h1 className="text-3xl font-extrabold">{institution.name}</h1>
      <PolicyForm institution={details} policy={policy} llmConfigured={isLlmConfigured()} />
    </div>
  );
}
