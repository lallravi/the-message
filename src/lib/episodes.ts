import { del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";

export type EpisodeMutationResult = {
  error?: string;
  success?: boolean;
};

function parseEpisodeFields(titleValue: string, dateValue: string, seriesName: string) {
  const title = titleValue.trim();
  if (!title || !dateValue) {
    return { error: "Title and date are required." };
  }

  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return { error: "Please provide a valid date." };
  }

  return { title, date, seriesName: seriesName.trim() };
}

async function seriesIdForName(seriesName: string) {
  if (!seriesName) return null;
  const series = await prisma.series.upsert({
    where: { name: seriesName },
    update: {},
    create: { name: seriesName },
  });
  return series.id;
}

function isAllowedAudioUrl(audioUrl: string) {
  if (audioUrl.startsWith("/uploads/")) return true;
  try {
    const parsed = new URL(audioUrl);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.endsWith(".blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

export async function createEpisodeRecord(input: {
  title: string;
  dateValue: string;
  audioUrl: string;
  seriesName: string;
  uploadedById: string;
}): Promise<EpisodeMutationResult> {
  const parsed = parseEpisodeFields(input.title, input.dateValue, input.seriesName);
  if ("error" in parsed) return parsed;
  if (!input.audioUrl) {
    return { error: "Title, date, and audio file are all required." };
  }
  if (!isAllowedAudioUrl(input.audioUrl)) {
    return { error: "Audio file location is invalid." };
  }

  const seriesId = await seriesIdForName(parsed.seriesName);

  await prisma.episode.create({
    data: {
      title: parsed.title,
      date: parsed.date,
      audioUrl: input.audioUrl,
      uploadedById: input.uploadedById,
      seriesId,
    },
  });

  return { success: true };
}

export async function updateEpisodeRecord(
  episodeId: string,
  input: { title: string; dateValue: string; seriesName: string }
): Promise<EpisodeMutationResult> {
  const parsed = parseEpisodeFields(input.title, input.dateValue, input.seriesName);
  if ("error" in parsed) return parsed;

  const existing = await prisma.episode.findUnique({ where: { id: episodeId } });
  if (!existing) {
    return { error: "Episode not found." };
  }

  const seriesId = await seriesIdForName(parsed.seriesName);

  await prisma.episode.update({
    where: { id: episodeId },
    data: {
      title: parsed.title,
      date: parsed.date,
      seriesId,
    },
  });

  return { success: true };
}

export async function deleteEpisodeRecord(
  episodeId: string
): Promise<EpisodeMutationResult> {
  const existing = await prisma.episode.findUnique({ where: { id: episodeId } });
  if (!existing) {
    return { error: "Episode not found." };
  }

  await prisma.episode.delete({ where: { id: episodeId } });

  if (
    existing.audioUrl.startsWith("https://") &&
    existing.audioUrl.includes("blob.vercel-storage.com")
  ) {
    try {
      await del(existing.audioUrl);
    } catch {
      // The database row is already gone; leftover blob cleanup can be retried later.
    }
  }

  return { success: true };
}
