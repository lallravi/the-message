"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import {
  createEpisodeRecord,
  deleteEpisodeRecord,
  updateEpisodeRecord,
  type EpisodeMutationResult,
} from "@/lib/episodes";

export type CreateEpisodeState = EpisodeMutationResult;

export async function createEpisodeAction(
  title: string,
  dateValue: string,
  audioUrl: string,
  seriesName: string
): Promise<CreateEpisodeState> {
  const admin = await requireAdmin();
  if (!admin) {
    return { error: "You are not authorized to upload episodes." };
  }

  const result = await createEpisodeRecord({
    title,
    dateValue,
    audioUrl,
    seriesName,
    uploadedById: admin.id,
  });

  if (result.success) {
    revalidatePath("/the-message");
  }
  return result;
}

export async function updateEpisodeAction(
  episodeId: string,
  formData: FormData
): Promise<EpisodeMutationResult> {
  const admin = await requireAdmin();
  if (!admin) {
    return { error: "You are not authorized to edit episodes." };
  }

  const result = await updateEpisodeRecord(episodeId, {
    title: String(formData.get("title") ?? ""),
    dateValue: String(formData.get("date") ?? ""),
    seriesName: String(formData.get("series") ?? ""),
  });

  if (result.success) {
    revalidatePath("/the-message");
  }
  return result;
}

export async function deleteEpisodeAction(
  episodeId: string
): Promise<EpisodeMutationResult> {
  const admin = await requireAdmin();
  if (!admin) {
    return { error: "You are not authorized to delete episodes." };
  }

  const result = await deleteEpisodeRecord(episodeId);
  if (result.success) {
    revalidatePath("/the-message");
  }
  return result;
}
