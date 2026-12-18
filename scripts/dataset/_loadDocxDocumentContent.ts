import mammoth from "mammoth";

/* Read the plain text paragraphs of a .docx file */
export async function loadDocxDocumentContent(path: string) {
  const { value: pageContent } = await mammoth.extractRawText({ path });

  const clearedContent = pageContent
    .replace(/[\n\r]+/g, "\n")
    .replaceAll("\t", "")
    .replaceAll('"', "'");

  const paragraphs = clearedContent.split("\n");

  return paragraphs;
}
