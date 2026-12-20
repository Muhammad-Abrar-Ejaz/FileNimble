import { ImageResponse } from 'next/og';

export const alt = 'FileNimble — Any file. Right format. Browser-first online file converter.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #f7f8fc 0%, #eef2ff 55%, #e0e7ff 100%)',
          padding: '72px 80px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: '#4f46e5',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 28,
              fontWeight: 900,
            }}
          >
            F
          </div>
          <div style={{ fontSize: 34, fontWeight: 800, color: '#111827', letterSpacing: -0.5 }}>
            FileNimble
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 960 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 66, fontWeight: 900, color: '#111827', lineHeight: 1.08, letterSpacing: -1.5 }}>
            <span>Any file.</span>
            <span style={{ color: '#4f46e5' }}>Right format.</span>
          </div>
          <div style={{ fontSize: 28, color: '#4b5563', lineHeight: 1.35 }}>
            Free PDF, image, data, and archive converters with clear processing labels and practical limits.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16 }}>
          <div
            style={{
              padding: '12px 24px',
              borderRadius: 999,
              background: '#ffffff',
              border: '2px solid #e5e7eb',
              color: '#111827',
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            41 Live Tools
          </div>
          <div
            style={{
              padding: '12px 24px',
              borderRadius: 999,
              background: '#ecfdf5',
              border: '2px solid #a7f3d0',
              color: '#047857',
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            Browser-First Privacy
          </div>
          <div
            style={{
              padding: '12px 24px',
              borderRadius: 999,
              background: '#eef2ff',
              border: '2px solid #c7d2fe',
              color: '#4338ca',
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            No Sign-Up
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
