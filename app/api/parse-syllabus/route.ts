import { isSjsuEmail } from "@/utils/auth/sjsuEmail";
import { extractPdfText } from "@/utils/pdf/extractPdfText";
import { PdfReadError } from "@/utils/pdf/pdfReadError";
import { readUploadedPdf } from "@/utils/pdf/readUploadedPdf";
import { getAuthUser } from "@/utils/supabase/server";
import { isLocalPreview } from "@/utils/preview";
import { parseSyllabus } from "@/utils/syllabus/parseSyllabus";

export const runtime = "nodejs";

const unreadable = "The PDF could not be read. Try a text-based syllabus PDF.";

export async function POST(request: Request) {
  // The local demo has no accounts; parsing runs on this machine only.
  const user = isLocalPreview() ? null : await getAuthUser();
  if (!isLocalPreview() && !user) {
    return Response.json(
      { error: "Sign in with your SJSU account to upload a syllabus." },
      { status: 401 },
    );
  }
  if (user && (!user.email || !isSjsuEmail(user.email))) {
    return Response.json(
      { error: "Use your SJSU email address to upload a syllabus." },
      { status: 403 },
    );
  }

  try {
    const bytes = await readUploadedPdf(request, "syllabus");
    const text = await extractPdfText(bytes, {
      invalidMessage: "Please upload a PDF syllabus.",
      unreadableMessage: unreadable,
    });
    return Response.json(parseSyllabus(text));
  } catch (error) {
    if (error instanceof PdfReadError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: unreadable }, { status: 422 });
  }
}
