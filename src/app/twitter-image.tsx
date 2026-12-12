import {
  createPrismOgImage,
  prismOgImageAlt,
  prismOgImageContentType,
  prismOgImageSize,
} from "@/lib/og-image";

export const alt = prismOgImageAlt;
export const size = prismOgImageSize;
export const contentType = prismOgImageContentType;

export default function Image() {
  return createPrismOgImage();
}
