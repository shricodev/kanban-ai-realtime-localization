import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";

import { runTriage } from "@/lib/labs/triage";

const RequestSchema = z.object({
  repo: z.string().min(1),
  title: z.string().min(1),
  report: z.string().min(1),
});

const LABS_COOKIE = "labs_triage_user";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = RequestSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: validated.error.flatten() },
        { status: 422 },
      );
    }

    const cookieStore = cookies();
    let userId = cookieStore.get(LABS_COOKIE)?.value;
    if (!userId) {
      userId = crypto.randomUUID();
    }

    const result = await runTriage({ userId, ...validated.data });
    const response = NextResponse.json(result);

    if (!cookieStore.get(LABS_COOKIE)) {
      response.cookies.set({
        name: LABS_COOKIE,
        value: userId,
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      });
    }

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
