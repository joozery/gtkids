"use client";

import { useParams } from "next/navigation";
import { ProductEditor } from "./product-editor";

export function ProductEditorRoute() {
  const { slug } = useParams<{ slug: string }>();
  return <ProductEditor key={slug} slug={slug} />;
}
