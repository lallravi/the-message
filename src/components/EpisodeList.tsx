import AudioPlayer from "@/components/AudioPlayer";
import AdminEpisodeControls from "@/components/AdminEpisodeControls";

export type EpisodeListItem = {
  id: string;
  title: string;
  date: Date;
  seriesName: string | null;
};

export default function EpisodeList({
  episodes,
  isAdmin = false,
  existingSeries = [],
}: {
  episodes: EpisodeListItem[];
  isAdmin?: boolean;
  existingSeries?: string[];
}) {
  if (episodes.length === 0) {
    return (
      <p className="text-sm text-foreground/60">
        No episodes have been posted yet. Check back soon.
      </p>
    );
  }

  return (
    <ul className="space-y-5">
      {episodes.map((episode) => (
        <li
          key={episode.id}
          className="rounded-lg border border-border bg-background p-4 sm:p-5"
        >
          <h3 className="font-serif text-lg font-semibold text-foreground">
            {episode.title}
          </h3>
          <p className="mt-1 text-xs uppercase tracking-wide text-foreground/50">
            {new Date(episode.date).toLocaleDateString(undefined, {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
          <AudioPlayer episodeId={episode.id} />
          {isAdmin && (
            <AdminEpisodeControls
              episodeId={episode.id}
              title={episode.title}
              date={episode.date.toISOString().slice(0, 10)}
              seriesName={episode.seriesName ?? ""}
              existingSeries={existingSeries}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
