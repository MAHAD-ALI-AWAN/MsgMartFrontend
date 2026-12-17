const SIDE = 1024;

/** A photo made small enough to send to the AI, as a JPEG data URL. */
export async function toSearchImage(file: Blob): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

/** A product photo made at most 1200px a side, as a JPEG file to upload. */
export async function toProductPhoto(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const draw = canvas.getContext("2d")!;
  // A see-through PNG gets the white the shop shows photos on.
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("The photo could not be read."))), "image/jpeg", 0.85));
}

/** The photo or screenshot of a money transfer, small enough to send with it (a JPEG data URL, under about 1.5 MB). */
export async function toReceiptImage(file: Blob): Promise<string> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("That file is not a photo we can use. Take a screenshot of the transfer and add it.");
  });
  const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const draw = canvas.getContext("2d")!;
  // A see-through screenshot gets a white page, so it stays readable.
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.75);
}
