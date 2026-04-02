import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { FileText, Upload, Trash2, Download, Eye, File, Image, FileSpreadsheet, Loader2 } from "lucide-react";
import { format } from "date-fns";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const CATEGORIES = [
  { value: "blood_test", label: "Blood Test" },
  { value: "prescription", label: "Prescription" },
  { value: "report", label: "Medical Report" },
  { value: "scan", label: "Scan / X-Ray" },
  { value: "insurance", label: "Insurance" },
  { value: "other", label: "Other" },
];

const categoryColor: Record<string, string> = {
  blood_test: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  prescription: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  report: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  scan: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  insurance: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  other: "bg-muted text-muted-foreground",
};

function fileIcon(mime: string) {
  if (mime.startsWith("image/")) return <Image className="w-5 h-5" />;
  if (mime.includes("pdf")) return <FileText className="w-5 h-5" />;
  if (mime.includes("sheet") || mime.includes("csv")) return <FileSpreadsheet className="w-5 h-5" />;
  return <File className="w-5 h-5" />;
}

function humanSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const Documents = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState("other");
  const [filterCat, setFilterCat] = useState("all");

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ["documents", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const deleteMut = useMutation({
    mutationFn: async (doc: typeof docs[0]) => {
      await supabase.storage.from("health-documents").remove([doc.file_path]);
      const { error } = await supabase.from("documents").delete().eq("id", doc.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documents"] });
      toast.success("Document deleted");
    },
    onError: () => toast.error("Failed to delete document"),
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 20 * 1024 * 1024) {
      toast.error("File must be under 20 MB");
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${user.id}/${Date.now()}.${ext}`;

      const { error: storageErr } = await supabase.storage
        .from("health-documents")
        .upload(path, file);
      if (storageErr) throw storageErr;

      const { error: dbErr } = await supabase.from("documents").insert({
        user_id: user.id,
        file_name: file.name,
        file_path: path,
        file_size: file.size,
        mime_type: file.type || "application/octet-stream",
        category,
      });
      if (dbErr) throw dbErr;

      qc.invalidateQueries({ queryKey: ["documents"] });
      toast.success("Document uploaded");
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDownload = async (doc: typeof docs[0]) => {
    const { data, error } = await supabase.storage
      .from("health-documents")
      .createSignedUrl(doc.file_path, 60);
    if (error || !data?.signedUrl) {
      toast.error("Failed to get download link");
      return;
    }
    window.open(data.signedUrl, "_blank");
  };

  const filtered = filterCat === "all" ? docs : docs.filter((d) => d.category === filterCat);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Health Documents</h1>
        <p className="text-muted-foreground mt-1">Upload and manage blood tests, prescriptions & reports</p>
      </div>

      {/* Upload section */}
      <Card className="p-4 space-y-3">
        <p className="font-semibold text-foreground">Upload New Document</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            ref={fileRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.csv"
            onChange={handleUpload}
            disabled={uploading}
            className="flex-1"
          />
          {uploading && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> Uploading…
            </div>
          )}
        </div>
      </Card>

      {/* Filter */}
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-muted-foreground">Filter:</span>
        <Select value={filterCat} onValueChange={setFilterCat}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge variant="secondary" className="ml-auto">{filtered.length} document{filtered.length !== 1 ? "s" : ""}</Badge>
      </div>

      {/* Document list */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 flex flex-col items-center justify-center min-h-[200px]">
          <Upload className="w-12 h-12 text-muted-foreground/40 mb-4" />
          <p className="text-muted-foreground font-medium">No documents yet</p>
          <p className="text-sm text-muted-foreground/70">Upload your first lab report or prescription above</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((doc) => (
            <Card key={doc.id} className="p-3 flex items-center gap-3">
              <div className="shrink-0 text-muted-foreground">
                {fileIcon(doc.mime_type)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-foreground truncate">{doc.file_name}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <Badge className={categoryColor[doc.category] || categoryColor.other} variant="secondary">
                    {CATEGORIES.find((c) => c.value === doc.category)?.label || doc.category}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{humanSize(doc.file_size)}</span>
                  <span className="text-xs text-muted-foreground">{format(new Date(doc.created_at), "dd MMM yyyy")}</span>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="icon" onClick={() => handleDownload(doc)} title="View / Download">
                  <Eye className="w-4 h-4" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" title="Delete">
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete document?</AlertDialogTitle>
                      <AlertDialogDescription>
                        "{doc.file_name}" will be permanently removed.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => deleteMut.mutate(doc)}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Documents;
