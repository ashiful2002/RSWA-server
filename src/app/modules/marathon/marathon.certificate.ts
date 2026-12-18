import fs from "fs";
import path from "path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

let cachedFontBytes: Buffer | null = null;

const resolveAssetPath = (filename: string): string | null => {
  const candidates = [
    path.resolve(__dirname, `../../../assets/${filename}`),
    path.join(process.cwd(), `src/assets/${filename}`),
    path.join(process.cwd(), `assets/${filename}`),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
};

export const loadCertificateTemplateBytes = (): Buffer => {
  const filePath = resolveAssetPath("marathon-certificate.jpg");
  if (!filePath) {
    throw new Error(
      "Marathon certificate template not found at src/assets/marathon-certificate.jpg"
    );
  }
  return fs.readFileSync(filePath);
};

const loadGreatVibesFontBytes = (): Buffer | null => {
  if (cachedFontBytes) return cachedFontBytes;
  const filePath = resolveAssetPath("GreatVibes-Regular.ttf");
  if (!filePath) return null;
  cachedFontBytes = fs.readFileSync(filePath);
  return cachedFontBytes;
};

export const generateMarathonCertificatePdf = async (
  participantName: string,
  templateBytes?: Buffer
): Promise<Buffer> => {
  const bytes = templateBytes || loadCertificateTemplateBytes();
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const templateImage = await pdfDoc.embedJpg(bytes);

  const pageWidth = 842;
  const pageHeight = (templateImage.height / templateImage.width) * pageWidth;
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  page.drawImage(templateImage, {
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
  });

  const displayName = (participantName || "Participant").trim();
  const customFontBytes = loadGreatVibesFontBytes();
  const font = customFontBytes
    ? await pdfDoc.embedFont(customFontBytes)
    : await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

  const maxTextWidth = pageWidth * 0.72;
  let fontSize = customFontBytes ? 48 : 34;
  while (
    font.widthOfTextAtSize(displayName, fontSize) > maxTextWidth &&
    fontSize > 20
  ) {
    fontSize -= 1;
  }

  const textWidth = font.widthOfTextAtSize(displayName, fontSize);
  const x = (pageWidth - textWidth) / 2;
  // Positioned centered in the blank space right above the gold horizontal line
  const y = pageHeight * 0.485;

  page.drawText(displayName, {
    x,
    y,
    size: fontSize,
    font,
    color: rgb(0.16, 0.2, 0.18),
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
};
