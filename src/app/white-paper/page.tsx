import type { Metadata } from "next";
import { WhitePaperPage } from "@/features/marketing/WhitePaperPage";
import { paper } from "@/features/marketing/engine/content-white-paper.js";
import { ROUTES, WHITE_PAPER_PDF_HREF } from "@/features/marketing/routes";

const title = `${paper.title}: ${paper.subtitle}`;

export const metadata: Metadata = {
  title: `${title} | GenEd White Paper`,
  description: paper.summary,
  alternates: { canonical: ROUTES.whitePaper },
  openGraph: {
    type: "article",
    title,
    description: paper.summary,
    url: ROUTES.whitePaper,
    images: [{ url: "/zoovi/white-paper/cover.png", width: 827, height: 466, alt: paper.cover.alt }],
  },
};

// Report structured data, so search engines know what this page is and where the PDF lives (static copy, nothing user-supplied)
const structuredData = {
  "@context": "https://schema.org",
  "@type": "Report",
  headline: title,
  name: paper.title,
  alternativeHeadline: paper.subtitle,
  description: paper.summary,
  isPartOf: { "@type": "PublicationIssue", issueNumber: paper.issue, isPartOf: { "@type": "Periodical", name: paper.series } },
  author: { "@type": "Organization", name: "GenEd" },
  publisher: { "@type": "Organization", name: "GenEd" },
  datePublished: paper.published,
  inLanguage: "en",
  encoding: { "@type": "MediaObject", contentUrl: WHITE_PAPER_PDF_HREF, encodingFormat: "application/pdf" },
  citation: paper.references.map((r) => r.text),
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        // JSON.stringify of our own copy; "<" escaped so no string can close the script tag
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <WhitePaperPage />
    </>
  );
}
