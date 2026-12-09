// The shape of a catalog product's details; the rows are in the database.
export interface ProductSpecGroup {
  title: string;
  rows: [label: string, value: string][];
}

export interface ProductReview {
  id: string;
  author: string;
  city: string;
  rating: number;
  title: string;
  body: string;
  date: string;
  verified: boolean;
  helpful: number;
}

export interface ProductDetail {
  id: string;
  category: string;
  rating: number;
  reviewCount: number;
  description: string;
  highlights: string[];
  specs: ProductSpecGroup[];
  inBox: string[];
  colors: string[];
  warranty: string;
  delivery: string;
  returns: string;
  /** Labels shown under the gallery slides. */
  gallery: string[];
  /**
   * Optional real photos, one per gallery slide. When omitted the gallery
   * shows illustrated placeholders, so add URLs here once you have photos.
   */
  imageUrls?: string[];
  /** Share of reviews per star, index 0 = 5 stars … index 4 = 1 star (percent). */
  distribution: number[];
  reviews: ProductReview[];
}

export function formatCount(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);
}
