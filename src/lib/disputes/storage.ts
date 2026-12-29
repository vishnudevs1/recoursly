import "server-only";
import { DISPUTES } from "@/config/disputes";
import { createAdminClient } from "@/lib/supabase/admin";

let bucketReady = false;

/**
 * Makes sure the private "evidence" folder exists in Supabase Storage.
 * Retried on every call until it works, so setting up storage later is fine.
 */
export async function ensureEvidenceBucket(): Promise<boolean> {
  if (bucketReady) return true;
  const supabase = createAdminClient();
  const { data: existing } = await supabase.storage.getBucket(DISPUTES.evidence.bucket);
  if (existing) {
    bucketReady = true;
    return true;
  }
  const { error } = await supabase.storage.createBucket(DISPUTES.evidence.bucket, {
    public: false,
    allowedMimeTypes: Object.values(DISPUTES.evidence.types),
    fileSizeLimit: DISPUTES.evidence.maxFileBytes,
  });
  if (error && !/already exists/i.test(error.message)) {
    console.error(`Could not create the evidence bucket: ${error.message}`);
    return false;
  }
  bucketReady = true;
  return true;
}

/** A short-lived link the customer can open to view one of their evidence files. */
export async function signEvidenceUrl(path: string): Promise<string | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.storage
    .from(DISPUTES.evidence.bucket)
    .createSignedUrl(path, DISPUTES.evidence.linkLifetimeSeconds);
  if (error || !data) return null;
  return data.signedUrl;
}

export async function removeEvidenceFile(path: string): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase.storage.from(DISPUTES.evidence.bucket).remove([path]);
  if (error) console.error(`Could not remove evidence file: ${error.message}`);
}
