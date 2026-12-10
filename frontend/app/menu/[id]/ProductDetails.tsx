'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ChevronLeft, Plus, ShoppingCart, Clock, Utensils, CheckCircle2, X, SlidersHorizontal } from 'lucide-react';
import { Product } from '@/lib/types';
import { useCart } from '@/context/CartContext';

interface ProductDetailsProps {
  product: Product;
}

export default function ProductDetails({ product }: ProductDetailsProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const [isAdding, setIsAdding] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [removedIngredients, setRemovedIngredients] = useState<string[]>([]);

  const toggleIngredient = (ingredient: string) => {
    setRemovedIngredients(prev =>
      prev.includes(ingredient)
        ? prev.filter(i => i !== ingredient)
        : [...prev, ingredient]
    );
  };

  const handleAddToCart = () => {
    addItem(product, quantity, removedIngredients);
    setIsAdding(true);
    setTimeout(() => setIsAdding(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#fafafa] pb-20">
      {/* Header / Back Button */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <button
          onClick={() => router.back()}
          className="group flex items-center gap-2 bg-white/80 backdrop-blur-md px-4 py-2 rounded-2xl shadow-sm border border-gray-100 hover:bg-white transition-all"
        >
          <ChevronLeft className="h-5 w-5 text-gray-900 group-hover:-translate-x-1 transition-transform" />
          <span className="font-bold text-gray-900">Back</span>
        </button>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
        {/* Left: Product Image — rendered immediately so it can be the LCP paint */}
        <div className="relative aspect-square rounded-[3rem] overflow-hidden shadow-2xl shadow-red-500/10 border border-gray-100">
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
            priority
          />
          <div className="absolute top-6 left-6 bg-white/90 backdrop-blur-md px-4 py-1.5 rounded-full shadow-sm">
            <span className="text-red-600 text-xs font-black uppercase tracking-widest">{product.category}</span>
          </div>
        </div>

        {/* Right: Product Info */}
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex flex-col h-full"
        >
          <h1 className="text-5xl md:text-6xl font-black text-gray-900 mb-6 tracking-tight leading-none">
            {product.name}
          </h1>

          <p className="text-xl text-gray-500 font-medium leading-relaxed mb-8">
            {product.description}
          </p>

          {/* Ingredient customization */}
          {(product.ingredients?.length ?? 0) > 0 && (
            <div className="mb-8 bg-white rounded-3xl border border-gray-100 p-6">
              <div className="flex items-center gap-2 mb-1">
                <SlidersHorizontal className="h-5 w-5 text-red-500" />
                <h2 className="text-lg font-black text-gray-900">Make it yours</h2>
              </div>
              <p className="text-sm text-gray-600 font-medium mb-4">
                Tap an ingredient to remove it from your order
              </p>
              <div className="flex flex-wrap gap-2">
                {product.ingredients!.map(ingredient => {
                  const removed = removedIngredients.includes(ingredient);
                  return (
                    <button
                      key={ingredient}
                      type="button"
                      onClick={() => toggleIngredient(ingredient)}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold border transition-all duration-200 active:scale-95 ${
                        removed
                          ? 'bg-red-50 border-red-200 text-red-600 line-through opacity-70'
                          : 'bg-gray-50 border-gray-100 text-gray-700 hover:border-red-300 hover:text-red-500'
                      }`}
                    >
                      {removed && <X className="h-3.5 w-3.5" />}
                      {ingredient}
                    </button>
                  );
                })}
              </div>
              {removedIngredients.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRemovedIngredients([])}
                  className="mt-4 text-xs font-bold text-gray-600 hover:text-red-500 underline underline-offset-4 transition-colors"
                >
                  Reset all ingredients
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-4 mb-10">
            {[
              { icon: Clock, label: 'Prep Time', value: '15-20 min' },
              {
                icon: Utensils,
                label: 'Ingredients',
                value: product.ingredients?.length ? `${product.ingredients.length} items` : 'Fresh',
              },
              { icon: CheckCircle2, label: 'Availability', value: 'In stock' },
            ].map((feature, i) => (
              <div key={i} className="bg-white p-4 rounded-3xl border border-gray-100 flex flex-col items-center text-center">
                <feature.icon className="h-6 w-6 text-red-500 mb-2" />
                <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-1">{feature.label}</span>
                <span className="text-xs font-black text-gray-900">{feature.value}</span>
              </div>
            ))}
          </div>

          <div className="mt-auto">
            <div className="flex items-center justify-between mb-8">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-gray-600 uppercase tracking-widest mb-1">Total Price</span>
                <span className="text-4xl font-black text-gray-900">${(Number(product.price) * quantity).toFixed(2)}</span>
              </div>

              <div className="flex items-center bg-white border border-gray-100 rounded-2xl p-1 shadow-sm">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-10 flex items-center justify-center font-black text-xl hover:bg-gray-50 rounded-xl transition-colors"
                >
                  -
                </button>
                <span className="w-12 text-center font-black text-lg">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  aria-label="Increase quantity"
                  className="w-10 h-10 flex items-center justify-center font-black text-xl hover:bg-gray-50 rounded-xl transition-colors"
                >
                  +
                </button>
              </div>
            </div>

            <button
              onClick={handleAddToCart}
              disabled={isAdding}
              className={`w-full py-5 rounded-[2rem] font-black text-xl flex items-center justify-center gap-3 transition-all duration-300 shadow-2xl ${
                isAdding
                  ? 'bg-green-500 text-white shadow-green-500/20'
                  : 'bg-red-600 text-white hover:bg-black shadow-red-500/20 hover:shadow-black/20'
              }`}
            >
              {isAdding ? (
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex items-center gap-2">
                  <ShoppingCart className="h-6 w-6" />
                  <span>Added to Cart!</span>
                </motion.div>
              ) : (
                <>
                  <Plus className="h-6 w-6" />
                  <span>Add to Order</span>
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
