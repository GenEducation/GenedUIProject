import { whitePaperHtml } from "./engine/pages.js";
import { SiteShell } from "./components/SiteShell";

/** `/white-paper`: GenEd's white paper, "How AI Should Enter the Classroom", in full, with the PDF to download. */
export function WhitePaperPage() {
  return <SiteShell page="whitePaper" html={whitePaperHtml()} />;
}
