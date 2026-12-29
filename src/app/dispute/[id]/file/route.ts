import { loadPack } from "@/lib/disputes/load";
import { signEvidenceUrl } from "@/lib/disputes/storage";

/** Opens one attached evidence file through a short-lived private link. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = new URL(request.url).searchParams.get("path") ?? "";
  const loaded = await loadPack(id);
  if (!loaded || !loaded.evidence.some((file) => file.path === path)) {
    return new Response("Not found", { status: 404 });
  }
  const url = await signEvidenceUrl(path);
  if (!url) return new Response("The file is not available right now.", { status: 503 });
  return Response.redirect(url, 302);
}
