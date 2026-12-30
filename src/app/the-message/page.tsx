import type { Metadata } from "next";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import EpisodeList from "@/components/EpisodeList";
import HardRedirect from "@/components/HardRedirect";
import { rethrowIfNextInternal } from "@/lib/next-errors";
import UploadForm from "./UploadForm";

export const metadata: Metadata = {
  title: "The Message",
  description: "Private audio library.",
};

export default async function TheMessagePage() {
  let session;
  try {
    session = await auth();
  } catch (error) {
    rethrowIfNextInternal(error);
    console.error("Failed to read session on /the-message", error);
    return <HardRedirect href="/sign-in" />;
  }

  if (!session?.user) {
    return <HardRedirect href="/sign-in" />;
  }

  // Always re-check approval fresh from the database rather than trusting
  // the session token, since an admin may approve/revoke access at any
  // time after the session was issued.
  let user;
  try {
    user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        role: true,
        approved: true,
        accessRevoked: true,
        sessionVersion: true,
      },
    });
  } catch (error) {
    rethrowIfNextInternal(error);
    console.error("Failed to load member on /the-message", error);
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-serif text-3xl font-bold text-foreground">
          The Message
        </h1>
        <p className="mt-4 rounded-md bg-muted px-4 py-3 text-sm text-foreground/80">
          The sermon library could not be loaded just now. Please refresh, or
          go back to Members Only Sign In.
        </p>
      </div>
    );
  }

  if (
    !user ||
    user.sessionVersion !== (session.user.sessionVersion ?? 0) ||
    (user.role !== "ADMIN" && user.accessRevoked)
  ) {
    return <HardRedirect href="/sign-in" />;
  }

  const isApproved = user.role === "ADMIN" || user.approved;

  if (!isApproved) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-serif text-3xl font-bold text-foreground">
          The Message
        </h1>
        <p className="mt-4 rounded-md bg-muted px-4 py-3 text-sm text-foreground/80">
          Your account is awaiting approval before you can listen to sermons.
          A church admin needs to approve your account first — please check
          back soon.
        </p>
      </div>
    );
  }

  let episodes;
  let seriesList;
  try {
    [episodes, seriesList] = await Promise.all([
      prisma.episode.findMany({
        orderBy: { date: "desc" },
        include: { series: true },
      }),
      prisma.series.findMany({ orderBy: { name: "asc" } }),
    ]);
  } catch (error) {
    rethrowIfNextInternal(error);
    console.error("Failed to load episodes on /the-message", error);
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-serif text-3xl font-bold text-foreground">
          The Message
        </h1>
        <p className="mt-4 rounded-md bg-muted px-4 py-3 text-sm text-foreground/80">
          The sermon library could not be loaded just now. Please refresh and
          try again.
        </p>
      </div>
    );
  }

  const standalone = episodes.filter((e) => !e.series);
  const isAdmin = user.role === "ADMIN";
  const seriesNames = seriesList.map((s) => s.name);

  const toListItem = (episode: (typeof episodes)[number]) => ({
    id: episode.id,
    title: episode.title,
    date: episode.date,
    seriesName: episode.series?.name ?? null,
  });

  const seriesGroups = seriesList
    .map((series) => ({
      series,
      episodes: episodes
        .filter((e) => e.seriesId === series.id)
        // Chronological within a series, so members can follow along in order.
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .map(toListItem),
    }))
    .filter((group) => group.episodes.length > 0)
    // Newest series activity first.
    .sort(
      (a, b) =>
        b.episodes[b.episodes.length - 1].date.getTime() -
        a.episodes[a.episodes.length - 1].date.getTime()
    );

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="font-serif text-3xl font-bold text-foreground">
        The Message
      </h1>
      <p className="mt-2 text-sm text-foreground/70">
        Podcast episodes, newest first.
      </p>

      {isAdmin && (
        <div className="mt-8">
          <UploadForm existingSeries={seriesNames} />
        </div>
      )}

      <div className="mt-8 space-y-10">
        {seriesGroups.map(({ series, episodes: seriesEpisodes }) => (
          <div key={series.id}>
            <h2 className="font-serif text-xl font-bold text-foreground">
              {series.name}
            </h2>
            <div className="mt-4">
              <EpisodeList
                episodes={seriesEpisodes}
                isAdmin={isAdmin}
                existingSeries={seriesNames}
              />
            </div>
          </div>
        ))}

        {standalone.length > 0 && (
          <div>
            {seriesGroups.length > 0 && (
              <h2 className="font-serif text-xl font-bold text-foreground">
                Other episodes
              </h2>
            )}
            <div className="mt-4">
              <EpisodeList
                episodes={standalone.map(toListItem)}
                isAdmin={isAdmin}
                existingSeries={seriesNames}
              />
            </div>
          </div>
        )}

        {episodes.length === 0 && (
          <p className="text-sm text-foreground/60">
            No episodes have been posted yet. Check back soon.
          </p>
        )}
      </div>
    </div>
  );
}
