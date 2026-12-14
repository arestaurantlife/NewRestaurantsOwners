import { ReactNode } from "react";
import { ExternalLink, Download } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { downloadMedia } from "@/lib/mediaDelivery";
import { toast } from "sonner";

interface PdfViewerDialogProps {
  title: string;
  url: string;
  trigger: ReactNode;
  onAccess?: (action: "view" | "download") => void;
}

const PdfViewerDialog = ({ title, url, trigger, onAccess }: PdfViewerDialogProps) => {
  // A resource with no uploaded file has nothing to open, so it is not offered.
  if (!url || url === "#") return null;

  return (
    <Dialog onOpenChange={(o) => o && onAccess?.("view")}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] p-0 flex flex-col">
        <DialogHeader className="px-6 pt-6 pb-3 border-b">
          <DialogTitle className="font-display">{title}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 bg-muted/30">
          <iframe
            src={url}
            title={title}
            className="w-full h-full border-0"
          />
        </div>

        <DialogFooter className="px-6 py-3 border-t sm:justify-start gap-2">
          <>
              <Button variant="outline" size="sm" asChild>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Open in new tab
                </a>
              </Button>
              <Button variant="outline" size="sm" onClick={async () => {
                try { await downloadMedia(url, `${title}.pdf`); onAccess?.("download"); }
                catch { toast.error("Couldn't download this PDF. Please try again."); }
              }}>
                  <Download className="w-4 h-4 mr-2" />
                  Download
              </Button>
          </>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PdfViewerDialog;
