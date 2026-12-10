import Link from 'next/link';
import { api } from '@/lib/api';
import { Product } from '@/lib/types';
import ProductDetails from './ProductDetails';

interface PageProps {
  params: Promise<{ id: string }>;
}

async function loadProduct(id: string): Promise<Product | null> {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return null;
  }

  try {
    const data = await api.products.getById(numericId);
    return data.product;
  } catch {
    return null;
  }
}

export default async function ProductDetailsPage({ params }: PageProps) {
  const { id } = await params;
  const product = await loadProduct(id);

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#fafafa] text-center p-4">
        <h1 className="text-2xl font-black text-gray-900 mb-4">Product not found</h1>
        <Link
          href="/menu"
          className="bg-red-600 text-white font-bold px-8 py-3 rounded-2xl hover:bg-black transition-all"
        >
          Back to Menu
        </Link>
      </div>
    );
  }

  return <ProductDetails product={product} />;
}
