import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import {
  AbiAnalysisResult,
  ExportFormat,
  LearningSessionPoint,
  ScheduledStudyItem,
} from '../types/abi';

export interface GeneratedStudyArtifact {
  format: ExportFormat;
  fileName: string;
  mimeType: string;
  blob: Blob;
  base64: string;
}

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42) || 'hey-abi-study-pack'
  );
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

/** Generate a genuine, clean low-glare PDF study pack */
export async function generateStudyPdf(
  analysis: AbiAnalysisResult,
  schedule: ScheduledStudyItem[],
  curveHistory: LearningSessionPoint[]
): Promise<GeneratedStudyArtifact> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 54;

  const ensureSpace = (needed: number) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 54;
    }
  };

  // Header accent strip
  doc.setFillColor(15, 118, 110); // #0F766E
  doc.roundedRect(margin, y - 24, maxWidth, 34, 6, 6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Hey, ABI! — Study Pack', margin + 14, y - 3);
  y += 32;

  // Title & Summary
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  const titleLines = doc.splitTextToSize(analysis.title, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 22 + 6;

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const summaryLines = doc.splitTextToSize(analysis.summary, maxWidth);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 16 + 18;

  // Chunked Study Cards
  doc.setTextColor(15, 118, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Study Cards', margin, y);
  y += 18;

  analysis.chunks.forEach((chunk, idx) => {
    const bodyLines = doc.splitTextToSize(chunk.summary, maxWidth - 20);
    const blockHeight = 24 + bodyLines.length * 15 + 16;
    ensureSpace(blockHeight + 12);

    doc.setFillColor(244, 248, 248);
    doc.setDrawColor(204, 251, 241);
    doc.roundedRect(margin, y - 12, maxWidth, blockHeight, 6, 6, 'FD');

    doc.setTextColor(15, 118, 110);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(`${idx + 1}. ${chunk.title}`, margin + 12, y + 4);

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(bodyLines, margin + 12, y + 22);
    y += blockHeight + 12;
  });

  // Schedule & Learning Curve
  if (schedule.length > 0) {
    ensureSpace(70);
    doc.setTextColor(15, 118, 110);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Upcoming Study Schedule', margin, y);
    y += 18;

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    schedule.slice(0, 6).forEach((item) => {
      ensureSpace(22);
      doc.text(`• ${item.title} — ${item.timeLabel} (${item.stage})`, margin + 8, y);
      y += 17;
    });
    y += 8;
  }

  if (curveHistory.length > 0) {
    ensureSpace(50);
    const latest = curveHistory[curveHistory.length - 1];
    doc.setTextColor(15, 118, 110);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(
      `Learning Curve: ${curveHistory.length} session(s) · Latest Recall ${latest.recallScore}% · ${latest.stage}`,
      margin,
      y
    );
  }

  const blob = doc.output('blob');
  const fileName = `${slugifyTitle(analysis.title)}.pdf`;
  return {
    format: 'pdf',
    fileName,
    mimeType: 'application/pdf',
    blob,
    base64: await blobToBase64(blob),
  };
}

/** Generate a genuine PowerPoint (.pptx) calm study slide deck */
export async function generateStudyPptx(
  analysis: AbiAnalysisResult,
  schedule: ScheduledStudyItem[],
  curveHistory: LearningSessionPoint[]
): Promise<GeneratedStudyArtifact> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'Hey, ABI! (Assistive-Based Intelligence)';
  pptx.title = analysis.title;

  // Slide 1: Calm Title Slide
  const titleSlide = pptx.addSlide();
  titleSlide.background = { color: 'F4F8F8' };
  titleSlide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 10,
    h: 0.75,
    fill: { color: '0F766E' },
  });
  titleSlide.addText('Hey, ABI! — Study Deck', {
    x: 0.6,
    y: 0.18,
    w: 8.8,
    h: 0.4,
    fontSize: 16,
    bold: true,
    color: 'FFFFFF',
  });
  titleSlide.addText(analysis.title, {
    x: 0.7,
    y: 1.75,
    w: 8.6,
    h: 1.2,
    fontSize: 30,
    bold: true,
    color: '1E293B',
  });
  titleSlide.addText(analysis.summary, {
    x: 0.7,
    y: 3.1,
    w: 8.6,
    h: 1.2,
    fontSize: 16,
    color: '475569',
  });

  // Concept Slides (1 concept per slide)
  analysis.chunks.forEach((chunk, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: 'F4F8F8' };

    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.6,
      y: 0.55,
      w: 8.8,
      h: 4.4,
      fill: { color: 'FFFFFF' },
      line: { color: 'CCFBF1', width: 1.5 },
    });

    slide.addText(`Card ${idx + 1} · ${chunk.title}`, {
      x: 0.95,
      y: 0.9,
      w: 8.1,
      h: 0.6,
      fontSize: 22,
      bold: true,
      color: '0F766E',
    });

    slide.addText(chunk.summary, {
      x: 0.95,
      y: 1.7,
      w: 8.1,
      h: 2.0,
      fontSize: 17,
      color: '1E293B',
      valign: 'top',
    });

    slide.addText(`Remember: ${chunk.takeaway}`, {
      x: 0.95,
      y: 3.95,
      w: 8.1,
      h: 0.7,
      fontSize: 13.5,
      italic: true,
      color: '475569',
    });
  });

  // Final Slide: Schedule & Learning Curve
  const planSlide = pptx.addSlide();
  planSlide.background = { color: 'F4F8F8' };
  planSlide.addText('Study Schedule & Learning Curve', {
    x: 0.7,
    y: 0.6,
    w: 8.6,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: '0F766E',
  });

  const planLines =
    schedule.length > 0
      ? schedule.slice(0, 5).map((s) => `• ${s.title} (${s.timeLabel}) — ${s.stage}`).join('\n')
      : '• Schedule your next 20-minute review block on the Schedule & Learning Curve page.';

  planSlide.addText(planLines, {
    x: 0.7,
    y: 1.45,
    w: 8.6,
    h: 2.4,
    fontSize: 15,
    color: '1E293B',
    valign: 'top',
  });

  if (curveHistory.length > 0) {
    const latest = curveHistory[curveHistory.length - 1];
    planSlide.addText(
      `Progress: ${curveHistory.length} completed session(s) · Latest Recall: ${latest.recallScore}% · Stage: ${latest.stage}`,
      {
        x: 0.7,
        y: 4.15,
        w: 8.6,
        h: 0.6,
        fontSize: 14,
        bold: true,
        color: '0F766E',
      }
    );
  }

  const out = (await pptx.write({ outputType: 'blob' })) as Blob;
  const mimeType =
    'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  const blob = new Blob([out], { type: mimeType });
  const fileName = `${slugifyTitle(analysis.title)}.pptx`;

  return {
    format: 'pptx',
    fileName,
    mimeType,
    blob,
    base64: await blobToBase64(blob),
  };
}

/** Generate a genuine Word Document (.docx) study pack */
export async function generateStudyDocx(
  analysis: AbiAnalysisResult,
  schedule: ScheduledStudyItem[],
  curveHistory: LearningSessionPoint[]
): Promise<GeneratedStudyArtifact> {
  const children: Paragraph[] = [
    new Paragraph({
      children: [
        new TextRun({
          text: 'Hey, ABI! (Assistive-Based Intelligence) — Study Pack',
          color: '0F766E',
          bold: true,
          size: 20,
        }),
      ],
      spacing: { after: 120 },
    }),
    new Paragraph({
      text: analysis.title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 160 },
    }),
    new Paragraph({
      children: [new TextRun({ text: analysis.summary, color: '475569', size: 22 })],
      spacing: { after: 280 },
    }),
    new Paragraph({
      text: 'Study Cards',
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 140 },
    }),
  ];

  analysis.chunks.forEach((chunk, idx) => {
    children.push(
      new Paragraph({
        text: `${idx + 1}. ${chunk.title}`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 80 },
      }),
      new Paragraph({
        children: [new TextRun({ text: chunk.summary, color: '1E293B', size: 22 })],
        spacing: { after: 80 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Remember: ', bold: true, color: '0F766E', size: 20 }),
          new TextRun({ text: chunk.takeaway, color: '475569', size: 20 }),
        ],
        spacing: { after: 160 },
      })
    );
  });

  if (schedule.length > 0) {
    children.push(
      new Paragraph({
        text: 'Study Schedule',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 120 },
      })
    );
    schedule.forEach((item) => {
      children.push(
        new Paragraph({
          text: `☐ ${item.title} — ${item.timeLabel} (${item.stage})`,
          spacing: { after: 80 },
        })
      );
    });
  }

  if (curveHistory.length > 0) {
    const latest = curveHistory[curveHistory.length - 1];
    children.push(
      new Paragraph({
        text: 'Learning Curve Summary',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 100 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `Sessions Completed: ${curveHistory.length}  |  Latest Recall: ${latest.recallScore}%  |  Current Stage: ${latest.stage}`,
            bold: true,
            color: '0F766E',
            size: 21,
          }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const mimeType =
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const blob = await Packer.toBlob(doc);
  const fileName = `${slugifyTitle(analysis.title)}.docx`;

  return {
    format: 'docx',
    fileName,
    mimeType,
    blob,
    base64: await blobToBase64(blob),
  };
}
