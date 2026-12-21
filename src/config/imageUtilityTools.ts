import type { ImageUtilityMode } from '@/components/converter/image/ImageUtilityClient';

export interface ImageUtilityToolConfig {
  slug: ImageUtilityMode;
  title: string;
  description: string;
  limitsText: string;
  heading: string;
  explanation: string;
  limitations: string;
  steps: string[];
  faqs: Array<{ q: string; a: string }>;
  related: string[];
}

export const IMAGE_UTILITY_TOOLS: ImageUtilityToolConfig[] = [
  {
    slug: 'svg-to-png',
    title: 'SVG to PNG Converter',
    description:
      'Rasterize vector SVG graphics to crisp, transparent PNG images locally in your browser with automatic script and external-URL sanitization.',
    limitsText: 'Limit: up to 10 SVG files, 5 MiB each, 24 megapixels output max.',
    heading: 'Safe, sharp SVG rasterization in the browser',
    explanation:
      'Parses and sanitizes your SVG XML before rendering it onto an HTML5 Canvas at your chosen scale factor (0.5x to 4x), preserving transparency in the exported PNG.',
    limitations:
      'Scripts, foreignObject HTML, event handlers, DOCTYPE/ENTITY declarations, and external resource URLs (such as web fonts or remote images) are stripped or rejected for security. Output is capped at 16,384 px per side and 24 megapixels total.',
    steps: [
      'Select or drop up to 10 SVG files (max 5 MiB each).',
      'Choose a scale factor from 0.5x to 4x.',
      'Convert locally and download individual PNGs or a ZIP archive.',
    ],
    faqs: [
      {
        q: 'Does SVG to PNG preserve transparent backgrounds?',
        a: 'Yes. The canvas retains alpha transparency when exporting to PNG.',
      },
      {
        q: 'Why are scripts and external links stripped from SVGs?',
        a: 'SVG files can contain executable markup or tracking references. Sanitizing before rendering helps keep browser-side conversion safe.',
      },
      {
        q: 'Can I scale a small SVG up sharply?',
        a: 'Yes. Increase the scale slider up to 4x to render crisp high-DPI PNG images directly from vector geometry.',
      },
      {
        q: 'Are my SVG files uploaded to a server?',
        a: 'No. Parsing, sanitization, and rasterization run locally in your browser.',
      },
    ],
    related: ['svg-to-jpg', 'svg-to-pdf', 'png-to-ico', 'image-resize'],
  },
  {
    slug: 'svg-to-jpg',
    title: 'SVG to JPG Converter',
    description:
      'Convert vector SVG files into lightweight JPG images with configurable scale, compression quality, and background color.',
    limitsText: 'Limit: up to 10 SVG files, 5 MiB each, 24 megapixels output max.',
    heading: 'Fast SVG to JPEG conversion with background flattening',
    explanation:
      'Because JPEG does not support transparency, this tool flattens your sanitized SVG onto your chosen background color before encoding to JPG at your selected quality level.',
    limitations:
      'Scripts, foreignObject elements, DOCTYPE/ENTITY declarations, and external URLs are removed or rejected. Transparency is always filled with the selected solid color.',
    steps: [
      'Select or drop up to 10 SVG files (max 5 MiB each).',
      'Adjust scale, JPEG quality, and background fill color.',
      'Convert locally and download your JPG files.',
    ],
    faqs: [
      {
        q: 'What happens to transparent areas in my SVG?',
        a: 'JPEG does not support alpha transparency, so empty areas are filled with the background color you pick (white by default).',
      },
      {
        q: 'Which quality setting should I choose?',
        a: '85%–90% offers a strong balance between sharp edges and compact file sizes for most graphics.',
      },
      {
        q: 'Can I convert multiple SVGs at once?',
        a: 'Yes. Up to 10 SVG files can be converted in one batch and downloaded as a ZIP archive.',
      },
      {
        q: 'Are external fonts inside my SVG rendered?',
        a: 'No. External URLs are blocked during sanitization, so system fonts are substituted for remote web fonts.',
      },
    ],
    related: ['svg-to-png', 'svg-to-pdf', 'jpg-to-webp', 'image-compress'],
  },
  {
    slug: 'ico-to-png',
    title: 'ICO to PNG Converter',
    description:
      'Extract Windows icon (.ico) and favicon files as standard PNG images directly in your browser.',
    limitsText: 'Limit: up to 10 ICO files, 10 MiB each, max 64 frames per file.',
    heading: 'Inspect and extract multi-size ICO files',
    explanation:
      'Parses the Windows ICO binary directory with strict bounds checks, supporting both modern PNG-compressed frames and legacy DIB bitmap frames. Download either the highest-resolution frame or every embedded size.',
    limitations:
      'Files must begin with a valid ICO header (00 00 01 00). Corrupt or truncated directory entries and non-ICO formats such as CUR or ICNS are rejected.',
    steps: [
      'Select or drop one or more .ico files (max 10 MiB each).',
      'Optionally enable extracting all embedded icon resolutions.',
      'Convert and download the extracted PNG image(s).',
    ],
    faqs: [
      {
        q: 'Can I extract every size inside a favicon.ico?',
        a: 'Yes. Enable the checkbox to extract all embedded resolutions instead of only the largest frame.',
      },
      {
        q: 'Does it support transparency in ICO files?',
        a: 'Yes. PNG-encoded frames preserve their full alpha channel verbatim.',
      },
      {
        q: 'Why was my .ico file rejected?',
        a: 'Only files with a valid Windows ICO header and intact directory bounds are accepted. Renamed PNG or JPG files should use the regular image converters.',
      },
      {
        q: 'Is my icon uploaded anywhere?',
        a: 'No. Binary parsing and PNG export run locally inside your browser.',
      },
    ],
    related: ['png-to-ico', 'png-to-jpg', 'png-to-webp', 'image-resize'],
  },
  {
    slug: 'png-to-ico',
    title: 'PNG to ICO Converter',
    description:
      'Create a multi-resolution Windows .ico favicon from a PNG, JPG, or WebP image locally in your browser.',
    limitsText: 'Limit: 1 image, up to 25 MiB. Output icon sizes: 16–256 px.',
    heading: 'Build crisp multi-size favicons and app icons',
    explanation:
      'Centers and resizes your source image into your selected square icon sizes (16×16, 32×32, 48×48, 64×64, 128×128, and 256×256) and packs them as PNG-compressed frames inside a single standard Windows ICO file.',
    limitations:
      'Uses modern PNG-in-ICO framing supported by Windows Vista+, macOS, Linux, and all modern web browsers. Non-square images are letterboxed with transparent padding to avoid distortion.',
    steps: [
      'Select a PNG, JPG, or WebP image (square images work best).',
      'Toggle the icon sizes you want inside the .ico bundle.',
      'Generate and download your favicon.ico file.',
    ],
    faqs: [
      {
        q: 'Which sizes should I include for a website favicon?',
        a: 'Including 16×16, 32×32, and 48×48 covers most browser tabs and bookmarks; adding 256×256 supports high-DPI desktop shortcuts.',
      },
      {
        q: 'Will a non-square image get stretched?',
        a: 'No. The image is scaled proportionally and centered inside each square icon frame with transparent padding.',
      },
      {
        q: 'Does this preserve transparent backgrounds?',
        a: 'Yes. Transparent areas from PNG and WebP inputs remain transparent in the generated ICO.',
      },
      {
        q: 'Are files processed privately?',
        a: 'Yes. Resizing and ICO binary packing run entirely on your device.',
      },
    ],
    related: ['ico-to-png', 'image-resize', 'image-crop', 'png-to-webp'],
  },
  {
    slug: 'image-rotate',
    title: 'Image Rotator & Flipper',
    description:
      'Rotate images by 90°, 180°, or 270° and flip horizontally or vertically right in your browser.',
    limitsText: 'Limit: up to 10 images, 50 MiB each, 24 megapixels max.',
    heading: 'Quick lossless-orientation rotation and mirroring',
    explanation:
      'Transforms JPG, PNG, WebP, BMP, and GIF (first frame) images using HTML5 Canvas. Choose any right-angle rotation combined with horizontal or vertical mirroring and export in your preferred format.',
    limitations:
      'Animated GIFs export only the first frame. Re-encoding to JPG or WebP applies lossy compression according to the quality slider; choose PNG for lossless output.',
    steps: [
      'Select or drop up to 10 supported image files.',
      'Pick a rotation angle (0°, 90°, 180°, 270°) and optional flip directions.',
      'Apply the transform and download your rotated images.',
    ],
    faqs: [
      {
        q: 'Can I rotate and flip an image at the same time?',
        a: 'Yes. Select any rotation angle along with horizontal and/or vertical flip checkboxes.',
      },
      {
        q: 'Will rotating a JPG reduce quality?',
        a: 'Because the image is re-encoded through the browser canvas, choose PNG for lossless pixels or keep JPG quality at 90%–100%.',
      },
      {
        q: 'Does it work on multiple images at once?',
        a: 'Yes. Up to 10 images can be transformed in one batch and downloaded together as a ZIP.',
      },
      {
        q: 'Are my photos uploaded?',
        a: 'No. Every rotation and flip happens locally on your device.',
      },
    ],
    related: ['image-crop', 'image-resize', 'remove-image-metadata', 'image-watermark'],
  },
  {
    slug: 'image-watermark',
    title: 'Image Watermark Tool',
    description:
      'Add a customizable text watermark or diagonal tiled stamp to your images directly in the browser.',
    limitsText: 'Limit: up to 10 images, 50 MiB each, max 100-character watermark.',
    heading: 'Stamp clean text watermarks onto photos and graphics',
    explanation:
      'Overlay a corner, centered, or diagonal tiled text watermark with adjustable opacity, color, and output format without sending your images to an external service.',
    limitations:
      'Text watermarks support up to 100 characters using system sans-serif typography. Animated GIFs export only their first frame.',
    steps: [
      'Select or drop up to 10 supported images.',
      'Enter your watermark text and choose position, opacity, and color.',
      'Apply the watermark and download individual files or a ZIP archive.',
    ],
    faqs: [
      {
        q: 'Can I create a repeating diagonal watermark?',
        a: 'Yes. Choose "Diagonal Tile" in the position menu to stamp the text across the full image.',
      },
      {
        q: 'What opacity works best for subtle protection?',
        a: '30%–50% opacity keeps the underlying image readable while clearly marking ownership.',
      },
      {
        q: 'Can I save watermarked PNGs with transparency?',
        a: 'Yes. Select PNG or keep the matching format to retain existing transparent backgrounds.',
      },
      {
        q: 'Are my originals modified or uploaded?',
        a: 'No. Processing occurs in browser memory and produces new downloadable files.',
      },
    ],
    related: ['remove-image-metadata', 'image-rotate', 'image-resize', 'image-compress'],
  },
  {
    slug: 'remove-image-metadata',
    title: 'Remove Image Metadata (EXIF Stripper)',
    description:
      'Strip EXIF, GPS location, camera model, IPTC, and XMP metadata by re-encoding images locally in your browser.',
    limitsText: 'Limit: up to 10 images, 50 MiB each, 24 megapixels max.',
    heading: 'Clean hidden metadata before sharing photos online',
    explanation:
      'Decodes raw pixel data onto a fresh HTML5 Canvas and re-encodes a new image file without copying source EXIF, GPS coordinates, timestamps, camera serials, IPTC, or XMP metadata blocks.',
    limitations:
      'Because the image is re-encoded from pixels, lossy formats (JPG/WebP) undergo one generation of compression. Select PNG for lossless pixel output, or adjust the quality slider for JPG/WebP. Animated GIFs export only the first frame.',
    steps: [
      'Select or drop up to 10 images you want to clean.',
      'Choose whether to keep the matching format or convert to PNG/JPG/WebP.',
      'Run metadata removal and download the clean copy.',
    ],
    faqs: [
      {
        q: 'Which metadata fields are removed?',
        a: 'Re-encoding from decoded pixels discards EXIF, GPS location tags, camera/lens info, timestamps, thumbnails, IPTC, and XMP blocks.',
      },
      {
        q: 'Does removing metadata affect image orientation?',
        a: 'The browser applies EXIF orientation when decoding pixels, so the cleaned image displays right-side up without relying on orientation tags.',
      },
      {
        q: 'Is the cleaned file guaranteed to be identical in byte size?',
        a: 'No. File size may shrink after removing metadata, or vary slightly depending on the output format and quality setting.',
      },
      {
        q: 'Are my private photos sent to any server?',
        a: 'No. Pixel decoding and re-encoding happen strictly inside your browser.',
      },
    ],
    related: ['image-compress', 'image-rotate', 'image-resize', 'jpg-to-webp'],
  },
];

export function getImageUtilityToolBySlug(slug: string): ImageUtilityToolConfig | undefined {
  return IMAGE_UTILITY_TOOLS.find((t) => t.slug === slug);
}
