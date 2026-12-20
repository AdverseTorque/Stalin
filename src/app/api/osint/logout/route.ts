import { cookies } from "next/headers";
import { OSINT_COOKIE } from "@/lib/osint/core";

export async function POST() {
  (await cookies()).delete(OSINT_COOKIE);
  return Response.json({ ok: true });
}
