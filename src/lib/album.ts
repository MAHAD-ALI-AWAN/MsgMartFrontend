// Pictures chosen together are sent together. The batch travels in the file name, which is encrypted
// with the rest of the message, so both phones know which pictures belong in one album.
const TAG = /~b([a-z0-9]{6})(?=\.[A-Za-z0-9]{1,5}$|$)/;

export const newBatch = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");

/** The same file, named so that it belongs to this batch. */
export function inBatch(file: File, batch: string): File {
  const dot = file.name.lastIndexOf(".");
  const [stem, ext] = dot > 0 ? [file.name.slice(0, dot), file.name.slice(dot)] : [file.name, ""];
  return new File([file], `${stem.slice(0, 80)}~b${batch}${ext}`, { type: file.type });
}

export const batchOf = (name?: string) => (name ? TAG.exec(name)?.[1] : undefined);

/** The name without the batch mark, for showing and saving. */
export const cleanName = (name: string) => name.replace(TAG, "");
