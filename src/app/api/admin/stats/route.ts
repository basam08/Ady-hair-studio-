import { NextResponse } from "next/server";
import { withOwner } from "@/lib/api";
import { getDashboardStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export const GET = withOwner(async () => {
  return NextResponse.json(await getDashboardStats());
});
