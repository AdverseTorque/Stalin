import { connection } from "next/server";
import { osintSecret } from "@/lib/osint/core";
import { getOsintViewer } from "@/lib/osint/viewer";

export async function GET() {
  await connection();
  const viewer = await getOsintViewer();
  return Response.json(
    { open: osintSecret() !== null, viewer: viewer && { name: viewer.name, email: viewer.email } },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
