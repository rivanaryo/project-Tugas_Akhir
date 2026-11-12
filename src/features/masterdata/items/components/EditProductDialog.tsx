import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '../../../../components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../../components/ui/dialog';
import { Input } from '../../../../components/ui/input';
import { Label } from '../../../../components/ui/label';
import { updateProductInputSchema } from '../schemas/product.schema';
import { useUpdateProduct } from '../hooks/useUpdateProduct';
import type { Product } from '../types/product.types';

interface EditProductDialogProps {
  open: boolean;
  product: Product | null;
  onOpenChange: (open: boolean) => void;
}

interface ProductApiErrorResponse {
  message?: string;
  errors?: { product_name?: string[] };
}

const DIMENSION_FIELDS = [['length_cm', 'Panjang (cm)'], ['width_cm', 'Lebar (cm)'], ['height_cm', 'Tinggi (cm)'], ['weight_kg', 'Berat (kg)']] as const;
type DimensionKey = (typeof DIMENSION_FIELDS)[number][0];
type ProductDraft = Partial<{ product_name: string; is_active: boolean } & Record<DimensionKey, string>>;

export function EditProductDialog({ open, product, onOpenChange }: EditProductDialogProps) {
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [productNameError, setProductNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const updateProductMutation = useUpdateProduct();
  const productName = draft?.product_name ?? product?.product_name ?? '';
  const isActive = draft?.is_active ?? product?.is_active ?? true;
  const dimensionValue = (key: DimensionKey) => draft?.[key] ?? (product?.[key] != null ? String(product[key]) : '');

  const closeDialog = (nextOpen: boolean) => {
    if (!nextOpen) {
      setDraft(null);
      setProductNameError(null);
      setFormError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!product) return;
    setProductNameError(null);
    setFormError(null);
    const toNumber = (value: string) => (value.trim() === '' ? undefined : Number(value));
    const parsed = updateProductInputSchema.safeParse({
      product_name: productName,
      is_active: isActive,
      length_cm: toNumber(dimensionValue('length_cm')),
      width_cm: toNumber(dimensionValue('width_cm')),
      height_cm: toNumber(dimensionValue('height_cm')),
      weight_kg: toNumber(dimensionValue('weight_kg')),
    });
    if (!parsed.success) {
      setProductNameError(parsed.error.issues.find((issue) => issue.path.includes('product_name'))?.message ?? null);
      return;
    }

    try {
      const result = await updateProductMutation.mutateAsync({ id: product.id, data: parsed.data });
      toast.success(result.message);
      setDraft(null);
      onOpenChange(false);
    } catch (error) {
      if (axios.isAxiosError<ProductApiErrorResponse>(error)) {
        const nameError = error.response?.data?.errors?.product_name?.[0];
        const message = nameError ?? error.response?.data?.message;
        if (message) {
          setProductNameError(nameError ?? null);
          setFormError(nameError ? null : message);
          toast.error(message);
          return;
        }
      }
      setFormError('Failed to update product. Please try again.');
      toast.error('Failed to update product. Please try again.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={closeDialog}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit Product</DialogTitle><DialogDescription>Perbarui data product yang dipilih.</DialogDescription></DialogHeader>
        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2"><Label htmlFor="edit-product-name">Product Name</Label><Input id="edit-product-name" value={productName} onChange={(event) => { setDraft({ ...draft, product_name: event.target.value }); setProductNameError(null); setFormError(null); }} placeholder="Masukkan nama product" autoFocus />{productNameError && <p className="text-sm text-rose-400">{productNameError}</p>}</div>
          <div className="space-y-2"><Label htmlFor="edit-product-active">Status</Label><label htmlFor="edit-product-active" className="flex items-center gap-2 text-sm text-text-h"><input id="edit-product-active" type="checkbox" checked={isActive} onChange={(event) => { setDraft({ ...draft, is_active: event.target.checked }); setFormError(null); }} className="h-4 w-4 rounded border border-border accent-accent" /><span>{isActive ? 'Aktif' : 'Tidak Aktif'}</span></label></div>
          <div className="space-y-2"><Label>Dimensi & Berat (opsional)</Label><p className="text-xs text-text">Wajib diisi agar produk bisa dipakai untuk generate Fleet Profiler dari Sales Delivery.</p><div className="grid grid-cols-2 gap-3">{DIMENSION_FIELDS.map(([key, label]) => <div key={key} className="space-y-1"><Label htmlFor={`edit-product-${key}`} className="text-xs">{label}</Label><Input id={`edit-product-${key}`} type="number" min="0" step="any" value={dimensionValue(key)} onChange={(event) => { setDraft({ ...draft, [key]: event.target.value }); setFormError(null); }} placeholder="-" /></div>)}</div></div>
          {formError && <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-400">{formError}</p>}
          <DialogFooter><DialogClose asChild><Button type="button" variant="secondary" disabled={updateProductMutation.isPending}>Batal</Button></DialogClose><Button type="submit" disabled={updateProductMutation.isPending || !product}>{updateProductMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
