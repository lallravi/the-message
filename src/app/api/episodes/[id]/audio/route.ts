import { NextRequest, NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { readFile, stat } from "fs/promises";
import path from "path";
import { requireApprovedListener } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const CONTENT_TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
};

const STREAM_HEADERS = {
  "Content-Disposition": "inline",
  "Cache-Control": "private, no-store",
  "Accept-Ranges": "bytes",
  "X-Content-Type-Options": "nosniff",
};

function contentTypeFor(filename: string) {
  return CONTENT_TYPES[path.extname(filename).toLowerCase()] ?? "application/octet-stream";
}

function isPrivateBlobUrl(url: string) {
  return url.includes(".private.blob.vercel-storage.com");
}

function applyStreamHeaders(headers: Headers, fallbackType: string) {
  headers.set("Content-Disposition", STREAM_HEADERS["Content-Disposition"]);
  headers.set("Cache-Control", STREAM_HEADERS["Cache-Control"]);
  headers.set("Accept-Ranges", STREAM_HEADERS["Accept-Ranges"]);
  headers.set("X-Content-Type-Options", STREAM_HEADERS["X-Content-Type-Options"]);
  if (!headers.get("content-type")) {
    headers.set("Content-Type", fallbackType);
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const listener = await requireApprovedListener();
  if (!listener) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const episode = await prisma.episode.findUnique({ where: { id } });
  if (!episode) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const range = request.headers.get("range") ?? undefined;

  if (episode.audioUrl.startsWith("/uploads/")) {
    const filePath = path.join(process.cwd(), "public", episode.audioUrl);
    const { size } = await stat(filePath);
    const contentType = contentTypeFor(filePath);

    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      const start = match ? parseInt(match[1], 10) : 0;
      const end = match && match[2] ? parseInt(match[2], 10) : size - 1;
      const buffer = await readFile(filePath);
      const chunk = buffer.subarray(start, end + 1);

      return new NextResponse(new Uint8Array(chunk), {
        status: 206,
        headers: {
          ...STREAM_HEADERS,
          "Content-Type": contentType,
          "Content-Length": String(chunk.length),
          "Content-Range": `bytes ${start}-${end}/${size}`,
        },
      });
    }

    const buffer = await readFile(filePath);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        ...STREAM_HEADERS,
        "Content-Type": contentType,
        "Content-Length": String(size),
      },
    });
  }

  if (isPrivateBlobUrl(episode.audioUrl)) {
    const blob = await get(episode.audioUrl, {
      access: "private",
      headers: range ? { Range: range } : undefined,
    });

    if (!blob || blob.statusCode !== 200 || !blob.stream) {
      return NextResponse.json({ error: "Failed to load audio" }, { status: 502 });
    }

    const headers = new Headers();
    blob.headers.forEach((value, key) => {
      headers.set(key, value);
    });
    applyStreamHeaders(headers, blob.blob.contentType || contentTypeFor(episode.audioUrl));
    headers.delete("content-disposition");
    headers.set("Content-Disposition", "inline");

    const status = range && headers.get("content-range") ? 206 : 200;
    return new NextResponse(blob.stream, { status, headers });
  }

  const upstreamHeaders: HeadersInit = {};
  if (range) upstreamHeaders.range = range;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    upstreamHeaders.authorization = `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`;
  }

  const upstream = await fetch(episode.audioUrl, { headers: upstreamHeaders });

  if (!upstream.ok && upstream.status !== 206) {
    return NextResponse.json({ error: "Failed to load audio" }, { status: 502 });
  }

  const headers = new Headers();
  const passthroughHeaders = [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
  ];
  for (const key of passthroughHeaders) {
    const value = upstream.headers.get(key);
    if (value) headers.set(key, value);
  }
  applyStreamHeaders(headers, contentTypeFor(episode.audioUrl));

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers,
  });
}
