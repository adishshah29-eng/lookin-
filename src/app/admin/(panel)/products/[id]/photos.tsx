"use client";

import Image from "next/image";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { MAX_PHOTOS } from "@/lib/product";
import type { ActionState } from "../../../action-form";
import { addPhoto, orderPhotos, removePhoto } from "../actions";

/** Shrinks a photo to at most 1600px and saves it as JPEG, on the phone, before it is sent. */
async function resize(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("no image");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

export function Photos({ productId, name, photos }: { productId: string; name: string; photos: { id: string; url: string }[] }) {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState("");

  const run = (job: () => Promise<ActionState>) =>
    startTransition(async () => {
      setError("");
      try {
        setError((await job()).error);
      } catch (e) {
        unstable_rethrow(e); // a redirect to the login page must go through
        setError("That did not work. Check your connection and try again.");
      }
    });

  const upload = (files: File[]) =>
    run(async () => {
      for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
        const photo = await resize(file).catch(() => null);
        if (!photo) return { error: `“${file.name}” could not be opened. Use a JPG, PNG or WebP photo.` };
        const data = new FormData();
        data.set("photo", photo);
        const result = await addPhoto(productId, data);
        if (result.error) return result;
      }
      const left = files.length - (MAX_PHOTOS - photos.length);
      return { error: left > 0 ? `${left} photo(s) not added: ${MAX_PHOTOS} at most.` : "" };
    });

  const ids = photos.map((p) => p.id);
  const move = (from: number, to: number) => {
    const list = [...ids];
    list.splice(to, 0, ...list.splice(from, 1));
    run(() => orderPhotos(productId, list));
  };

  return (
    <section className="card grid gap-3" aria-busy={busy}>
      <h2>Photos</h2>
      {photos.length === 0 && <p className="hint">No photos yet. The first one you add is the main photo.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((p, i) => (
          <li key={p.id} className="grid content-start gap-1">
            <span className="thumb !h-auto !w-full aspect-[4/5]">
              <Image src={p.url} alt={`${name}, photo ${i + 1}`} fill sizes="(max-width: 640px) 50vw, 180px" />
            </span>
            <div className="grid grid-cols-2 gap-1">
              <button type="button" className="ghost !px-0" disabled={busy || i === 0} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} earlier`}>←</button>
              <button type="button" className="ghost !px-0" disabled={busy || i === photos.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move photo ${i + 1} later`}>→</button>
            </div>
            {i === 0
              ? <p className="hint flex min-h-11 items-center justify-center">Main photo</p>
              : <button type="button" className="ghost !px-0" disabled={busy} onClick={() => move(i, 0)}>Make main</button>}
            <button type="button" className="hint min-h-11 cursor-pointer underline" disabled={busy}
              onClick={() => window.confirm("Remove this photo?") && run(() => removePhoto(productId, p.id))}>
              Remove<span className="sr-only"> photo {i + 1}</span>
            </button>
          </li>
        ))}
      </ul>
      {photos.length < MAX_PHOTOS && (
        <label className="field">
          Add photos ({photos.length} of {MAX_PHOTOS})
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} className="min-h-11 py-2 font-normal"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = ""; // so the same photo can be picked again
              if (files.length) upload(files);
            }} />
        </label>
      )}
      <p role="status" className="hint">{busy ? "Working…" : ""}</p>
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}
