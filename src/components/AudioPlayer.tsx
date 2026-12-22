"use client";

export default function AudioPlayer({ episodeId }: { episodeId: string }) {
  return (
    <audio
      controls
      controlsList="nodownload"
      preload="metadata"
      src={`/api/episodes/${episodeId}/audio`}
      className="mt-3 w-full"
      onContextMenu={(event) => event.preventDefault()}
    >
      Your browser does not support the audio element.
    </audio>
  );
}
