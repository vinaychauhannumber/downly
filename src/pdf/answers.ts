// Shared by the visible FAQ and its structured data. Keep answers specific to Downly.
export const answers: Record<string, [question: string, answer: string]> = {
  'merge-pdf': [
    'How do I combine PDFs in a specific order?',
    'Add the files and drag them into reading order or use the move arrows. Merge them and check the first page of each section before saving.',
  ],
  'split-pdf': [
    'How do I extract just a few pages from a PDF?',
    'Choose individual pages for separate files or enter a range for a continuous section. Use fixed intervals to divide a long document into equal groups.',
  ],
  'organize-pdf': [
    'How do I insert pages from another PDF?',
    'Add both documents, move the new page thumbnails into position and remove any pages you want to leave out of the final copy.',
  ],
  'rotate-pdf': [
    'Can I rotate one sideways page in a PDF?',
    'Yes. Enter only the page that needs correction and choose the clockwise rotation. A 270° clockwise turn rotates the page 90° to the left.',
  ],
  'crop-pdf': [
    'Does cropping a PDF remove private information?',
    'No. Cropping changes the visible page area. Content outside the margins can remain in the file. Use Redact PDF for sensitive text or images.',
  ],
  'compress-pdf': [
    'Will compressed PDFs still have selectable text?',
    'The Recommended and High settings turn pages into JPEG images. Text selection and interactive fields are lost with those settings. Keep the original for editing.',
  ],
  'repair-pdf': [
    'Can Downly restore missing pages in a damaged PDF?',
    'Repair can rebuild the index that points to stored objects. If page data is missing from the file, you may need a backup to recover it.',
  ],
  'ocr-pdf': [
    'Which languages can Downly recognize in a scanned PDF?',
    'Downly supports English, Hindi and Spanish OCR. Select the language of the scan and check names, dates and numbers against the original.',
  ],
  'pdf-to-word': [
    'Will my Word document look exactly like the PDF?',
    'Downly converts selectable text into editable paragraphs. Graphics and page layout can change. Check reading order, especially on pages with several columns.',
  ],
  'pdf-to-powerpoint': [
    'Can I edit individual words on the PowerPoint slides?',
    'Each PDF page becomes a single slide image. You can move or resize that image. To change a word, edit the PDF before converting it.',
  ],
  'pdf-to-excel': [
    'Why are some values in the wrong Excel column?',
    'Downly estimates cell boundaries from the spacing of PDF text. Tables with aligned columns work best. Verify column headings and totals before using formulas.',
  ],
  'pdf-to-jpg': [
    'How do I save a multipage PDF as separate pictures?',
    'Choose an image resolution and convert the PDF. Downly creates one JPEG per page and packages multiple images in a ZIP file. Extract it to see each picture.',
  ],
  'pdf-to-pdfa': [
    'What changes when I convert a PDF to PDF/A-2b?',
    'Downly creates an image of each page and checks the resulting PDF/A-2b file before download. The copy loses searchable text, links, form fields and digital signatures.',
  ],
  'pdf-to-markdown': [
    'How can I improve Markdown headings extracted from a PDF?',
    'Start with selectable text. Downly estimates heading levels from the document layout. Compare them with the original section titles and correct the Markdown hierarchy.',
  ],
  'word-to-pdf': [
    'Why did the page breaks move after converting Word to PDF?',
    'A substitute font can change the width of each line. Check headings and page breaks in the converted PDF, especially if the source document uses unusual fonts.',
  ],
  'powerpoint-to-pdf': [
    'Will PowerPoint animations play in the PDF?',
    'No. Slides become static pages. Check that the important content from each animation or video is visible in a still image before exporting.',
  ],
  'excel-to-pdf': [
    'How do I keep extra spreadsheet cells out of my PDF?',
    'Set the print area in the original spreadsheet before conversion. Check the exported pages for extra columns and blank sheets.',
  ],
  'jpg-to-pdf': [
    'Can I combine JPG, PNG and WebP images in one PDF?',
    'Yes. Add the pictures, arrange them in page order and choose a paper size, margins and orientation for the combined document.',
  ],
  'html-to-pdf': [
    'Why does the PDF look different from the original website?',
    'Downly extracts text from HTML and omits scripts, styles and remote images. The PDF preserves readable content without reproducing the website layout.',
  ],
  'scan-to-pdf': [
    'How do I straighten a photo of a document?',
    'Photograph the full sheet against a contrasting background. Move the detected corners to the four edges of the paper and check the corrected image before saving.',
  ],
  'pdf-editor': [
    'How can I change text in an existing PDF?',
    'Open the PDF, choose Edit Text and select a text object. Change the wording, review the layout and download a copy. If the page is a scan, use OCR to recognize the words first.',
  ],
  'watermark-pdf': [
    'How can I add a watermark without covering the text?',
    'Choose a text or image watermark, reduce its opacity and adjust its angle and position. Check a page with dense text before sharing the file.',
  ],
  'page-numbers': [
    'Can PDF page numbering start at a number other than one?',
    'Yes. Set the starting number before applying the counter. For example, start at 11 if this file follows a ten-page section.',
  ],
  'pdf-forms': [
    'How do I keep PDF fields fillable after saving?',
    'Leave Flatten forms turned off during export. Open the saved copy in a PDF reader and test a field before sending the form to others.',
  ],
  'sign-pdf': [
    'Does signing a PDF create a digital certificate?',
    'No. Downly places a visual signature that you draw, type or upload. It does not issue a certificate or verify the identity of the signer.',
  ],
  'unlock-pdf': [
    'Can I open a password-protected PDF if I forgot the password?',
    'Downly requires the valid password. If you have lost it, ask the document owner for access or a new copy.',
  ],
  'protect-pdf': [
    'Can Downly recover my PDF password later?',
    'No. Save the password somewhere secure and keep a backup of the original. Test opening the protected copy before sharing it.',
  ],
  'redact-pdf': [
    'What happens to text after redacting a PDF?',
    'Downly rebuilds the pages as images with the marked regions covered. This also removes selectable text elsewhere on the pages. Inspect every exported page before sharing.',
  ],
  'compare-pdf': [
    'How do I check what changed between two PDFs?',
    'Add the original first and the revision second. Review highlighted visual differences alongside extracted text. A change in spacing can affect the image even when the words are identical.',
  ],
  'summarize-pdf': [
    'How does Downly summarize a PDF without a browser AI model?',
    'Local ranking selects relevant passages from the document. The result uses existing sentences. Check the surrounding paragraphs for qualifications and context.',
  ],
  'translate-pdf': [
    'Will the translated PDF keep editable text?',
    'Downly exports flattened pages. Review the translated text before saving and keep the source PDF for future edits. Check names and numbers against the original.',
  ],
  'pdf-workflow': [
    'What gets saved in a PDF workflow?',
    'A recipe saves the sequence of operations for reuse. Put merging first and password protection last. You enter passwords again when needed because recipes exclude them.',
  ],
};
