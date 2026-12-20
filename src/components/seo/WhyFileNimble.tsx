import { ShieldCheck, Lock, Gauge, CheckCircle2 } from 'lucide-react';

interface WhyFileNimbleProps {
  mode: 'client' | 'server';
  toolLabel: string;
}

export function WhyFileNimble({ mode, toolLabel }: WhyFileNimbleProps) {
  const items =
    mode === 'client'
      ? [
          {
            icon: ShieldCheck,
            title: 'No server uploads',
            text: `File contents for ${toolLabel} stay in your browser memory on your device and are never uploaded to FileNimble servers.`,
          },
          {
            icon: Lock,
            title: 'No sign-up or watermarks',
            text: 'Use the converter directly in any modern browser with no account required, no email wall, and no added branding on downloads.',
          },
          {
            icon: Gauge,
            title: 'Clear practical limits',
            text: 'Supported formats, page counts, and file size caps are stated upfront before conversion so you know what to expect.',
          },
          {
            icon: CheckCircle2,
            title: 'Validated inputs and outputs',
            text: 'Files are checked by extension, MIME type, and content headers before processing begins to avoid silent corruption.',
          },
        ]
      : [
          {
            icon: ShieldCheck,
            title: 'Isolated temporary processing',
            text: `${toolLabel} uploads only after you start conversion and runs inside a network-disabled worker container.`,
          },
          {
            icon: Lock,
            title: 'One-hour automatic expiry',
            text: 'Uploaded inputs and completed outputs expire one hour after completion, and clearing files requests early deletion.',
          },
          {
            icon: Gauge,
            title: 'Strict safety & size limits',
            text: 'Archive path traversal, symlinks, encrypted archives, and oversized expanded outputs are rejected automatically.',
          },
          {
            icon: CheckCircle2,
            title: 'No sign-up required',
            text: 'Convert supported archives without creating an account or handing over an email address for download links.',
          },
        ];

  return (
    <section
      className="mx-auto max-w-4xl space-y-5"
      aria-labelledby="why-filenimble-heading"
    >
      <div className="space-y-1">
        <h2
          id="why-filenimble-heading"
          className="text-2xl font-bold text-text-strong"
        >
          Why use FileNimble for {toolLabel}
        </h2>
        <p className="text-sm text-text-muted">
          {mode === 'client'
            ? 'Built for private, browser-based conversion with honest format rules.'
            : 'Built for safe, bounded archive conversion with transparent temporary server handling.'}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-2xs"
            >
              <div className="mb-2 flex items-center gap-2 text-text-strong font-semibold text-sm">
                <Icon size={17} className="text-primary shrink-0" aria-hidden="true" />
                <span>{item.title}</span>
              </div>
              <p className="text-sm leading-relaxed text-text-muted">{item.text}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
