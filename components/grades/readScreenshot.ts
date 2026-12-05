/**
 * Reads the text in a screenshot of Canvas's Grades page, in the student's own browser. The
 * picture is never uploaded: the recognizer and its English data come from 4pointO's /ocr/ files
 * (see scripts/copy-ocr-files.mjs), and load only when a student picks a screenshot.
 */
export async function readScreenshot(file: File, onProgress?: (share: number) => void): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const at = (path: string) => new URL(path, window.location.href).href;
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  try {
    worker = await createWorker("eng", 1, {
      workerPath: at("/ocr/worker.min.js"),
      corePath: at("/ocr/"),
      langPath: at("/ocr/"),
      logger: (message: { status: string; progress: number }) => {
        if (message.status === "recognizing text") onProgress?.(message.progress);
      },
    });
    const { data } = await worker.recognize(file);
    return data.text;
  } catch {
    throw new Error("Couldn't read that picture.");
  } finally {
    await worker?.terminate().catch(() => {});
  }
}
