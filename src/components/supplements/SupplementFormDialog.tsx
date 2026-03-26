import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Tables } from "@/integrations/supabase/types";

type Supplement = Tables<"supplements">;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplement: Supplement | null;
  onSave: (data: any) => Promise<void>;
}

const CATEGORIES = [
  { value: "supplement", label: "💊 Supplement" },
  { value: "vitamin", label: "🌞 Vitamin" },
  { value: "mineral", label: "⚡ Mineral" },
  { value: "protein", label: "💪 Protein" },
  { value: "medication", label: "💉 Medication" },
  { value: "herbal", label: "🌿 Herbal" },
  { value: "other", label: "📦 Other" },
];

const UNITS = ["capsule", "tablet", "scoop", "ml", "mg", "g", "drop"];

export function SupplementFormDialog({ open, onOpenChange, supplement, onSave }: Props) {
  const { register, handleSubmit, reset, setValue, watch } = useForm({
    defaultValues: {
      name: "",
      brand: "",
      dosage: "",
      unit: "capsule",
      category: "supplement",
      notes: "",
      product_url: "",
    },
  });

  const category = watch("category");
  const unit = watch("unit");

  useEffect(() => {
    if (supplement) {
      reset({
        name: supplement.name,
        brand: supplement.brand || "",
        dosage: supplement.dosage || "",
        unit: supplement.unit || "capsule",
        category: supplement.category,
        notes: supplement.notes || "",
        product_url: supplement.product_url || "",
      });
    } else {
      reset({ name: "", brand: "", dosage: "", unit: "capsule", category: "supplement", notes: "", product_url: "" });
    }
  }, [supplement, open, reset]);

  const onSubmit = async (data: any) => {
    await onSave(data);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{supplement ? "Edit Supplement" : "Add Supplement"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label htmlFor="name">Name *</Label>
              <Input id="name" {...register("name", { required: true })} placeholder="e.g. Vitamin D3" />
            </div>
            <div>
              <Label htmlFor="brand">Brand</Label>
              <Input id="brand" {...register("brand")} placeholder="e.g. HealthKart" />
            </div>
            <div>
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setValue("category", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="dosage">Dosage</Label>
              <Input id="dosage" {...register("dosage")} placeholder="e.g. 1000 IU" />
            </div>
            <div>
              <Label>Unit</Label>
              <Select value={unit} onValueChange={(v) => setValue("unit", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {UNITS.map((u) => (
                    <SelectItem key={u} value={u}>{u}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" {...register("notes")} placeholder="Any special instructions..." rows={2} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{supplement ? "Update" : "Add Supplement"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
