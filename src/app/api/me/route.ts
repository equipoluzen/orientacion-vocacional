import { NextResponse } from "next/server";
import { getSupabase } from "@/server/supabase";
import { googleEnabled, persistenceEnabled, studentAccounts } from "@/server/env";
import { currentCohort, maskEmail } from "@/server/account";
import { pilotGateEnabled } from "@/server/pilot-codes";
import { CONSENT_VERSION } from "@/domain/consent";

/** Estado de la sesión para la interfaz: qué está disponible y quién está adentro. */
export async function GET() {
  const cohort = await currentCohort();
  const base = { persistence: persistenceEnabled, accounts: studentAccounts, google: googleEnabled, pilot: pilotGateEnabled ? { cohort } : null };
  const sb = await getSupabase();
  if (!sb) return NextResponse.json({ ...base, user: null });
  const { data } = await sb.auth.getUser();
  if (!data.user) return NextResponse.json({ ...base, user: null });
  const { data: row } = await sb.from("users").select("consent_version, role").eq("id", data.user.id).maybeSingle();
  return NextResponse.json(
    {
      ...base,
      user: {
        email: maskEmail(data.user.email),
        hasConsent: row?.consent_version === CONSENT_VERSION,
        isAdmin: row?.role === "admin",
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
