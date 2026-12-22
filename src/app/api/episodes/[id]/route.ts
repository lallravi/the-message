import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { deleteEpisodeRecord, updateEpisodeRecord } from "@/lib/episodes";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = (await request.json()) as {
    title?: string;
    date?: string;
    series?: string;
  };

  const result = await updateEpisodeRecord(id, {
    title: body.title ?? "",
    dateValue: body.date ?? "",
    seriesName: body.series ?? "",
  });

  if (result.error) {
    const status = result.error === "Episode not found." ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const result = await deleteEpisodeRecord(id);
  if (result.error) {
    const status = result.error === "Episode not found." ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }

  return NextResponse.json({ success: true });
}
