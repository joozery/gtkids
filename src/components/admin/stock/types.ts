export type StockItem = {
  sku: string;
  productId: string;
  name: string;
  image: string;
  color: string;
  pattern?: string;
  size: string;
  price: number;
  stock: number;
  lowStock: number;
  active: boolean;
};
