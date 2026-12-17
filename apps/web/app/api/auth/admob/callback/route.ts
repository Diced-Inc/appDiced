import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { exchangeAdMobCode } from "@/lib/google/admob";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { companyByKey } from "@/lib/companies";

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.redirect(
      new URL("/sign-in", req.nextUrl.origin)
    );
  }

  // state = empresa da conta Google (Trek, TN...); sem state = Diced. Empresa
  // desconhecida nunca cai na conexão da Diced.
  const state = req.nextUrl.searchParams.get("state");
  const company = state ? companyByKey(state) : companyByKey("diced");
  if (!company) {
    return NextResponse.redirect(new URL("/settings?admob=error", req.nextUrl.origin));
  }

  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(
      new URL("/settings?admob=error", req.nextUrl.origin)
    );
  }

  try {
    const tokens = await exchangeAdMobCode(code);
    const supabase = getSupabaseAdmin();

    const { error: dbError } = await supabase.from("api_connections").upsert(
      {
        provider: company.provider,
        user_id: userId,
        status: "connected",
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_expiry: new Date(
          Date.now() + tokens.expires_in * 1000
        ).toISOString(),
        error_message: null,
        // Conta Google pode ter mudado: a conta AdMob é redescoberta no próximo sync
        ...(company.key === "diced" ? {} : { config: null }),
        updated_at: new Date().toISOString(),
      } as Record<string, unknown>,
      { onConflict: "provider,user_id" }
    );
    if (dbError) throw new Error(`api_connections: ${dbError.message}`);

    return NextResponse.redirect(
      new URL("/settings?admob=connected", req.nextUrl.origin)
    );
  } catch (err) {
    console.error("AdMob OAuth callback error:", err);
    return NextResponse.redirect(
      new URL("/settings?admob=error", req.nextUrl.origin)
    );
  }
}
