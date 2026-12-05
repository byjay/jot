import React, { useCallback, useEffect, useRef, useState } from 'react';

export const Icon = ({
  name,
  className = '',
  size,
  filled,
}: {
  name: string;
  className?: string;
  size?: number;
  filled?: boolean;
}) => (
  <span
    className={`material-icons-round select-none leading-none ${className}`}
    style={{
      fontSize: size ? `${size}px` : undefined,
      fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0",
    }}
    aria-hidden="true"
  >
    {name}
  </span>
);

export const Logo = ({ size = 36 }: { size?: number }) => (
  <span
    className="inline-flex shrink-0 items-center justify-center rounded-[30%] bg-gradient-to-br from-[#0B6BCB] to-[#004B8D] text-white shadow-[0_6px_16px_rgba(0,103,172,0.35)]"
    style={{ width: size, height: size }}
    aria-hidden="true"
  >
    <Icon name="savings" size={Math.round(size * 0.58)} filled />
  </span>
);

export const Card = ({
  children,
  className = '',
  as: Tag = 'section',
}: {
  children: React.ReactNode;
  className?: string;
  as?: keyof JSX.IntrinsicElements;
}) => <Tag className={`card ${className}`}>{children}</Tag>;

export const SectionHeader = ({
  title,
  subtitle,
  icon,
  action,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  action?: React.ReactNode;
}) => (
  <div className="flex items-start justify-between gap-3">
    <div className="flex min-w-0 items-center gap-2.5">
      {icon && (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Icon name={icon} size={20} />
        </span>
      )}
      <div className="min-w-0">
        <h2 className="section-title truncate">{title}</h2>
        {subtitle && <p className="mt-0.5 truncate text-[12px] font-medium text-muted">{subtitle}</p>}
      </div>
    </div>
    {action}
  </div>
);

export const Badge = ({
  children,
  tone = 'gray',
  className = '',
}: {
  children: React.ReactNode;
  tone?: 'blue' | 'green' | 'red' | 'amber' | 'gray' | 'purple';
  className?: string;
}) => {
  const tones: Record<string, string> = {
    blue: 'bg-[#E8F3FF] text-[#1B64DA]',
    green: 'bg-[#E7F8EF] text-[#0E9F5B]',
    red: 'bg-[#FFF0F2] text-[#D62F3E]',
    amber: 'bg-[#FFF6E5] text-[#B26B00]',
    gray: 'bg-[#F2F4F6] text-[#4E5968]',
    purple: 'bg-[#F1EBFF] text-[#7A3DE0]',
  };
  return <span className={`chip ${tones[tone]} ${className}`}>{children}</span>;
};

export const Segmented = <T extends string>({
  value,
  options,
  onChange,
  className = '',
  size = 'md',
}: {
  value: T;
  options: { value: T; label: string; icon?: string }[];
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}) => (
  <div className={`no-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-[#F2F4F6] p-0.5 ${className}`}>
    {options.map((option) => {
      const active = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-bold transition ${
            size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-[12px]'
          } ${active ? 'bg-white text-ink shadow-sm' : 'text-sub hover:text-ink'}`}
        >
          {option.icon && (
            <span className="hidden sm:inline-flex">
              <Icon name={option.icon} size={14} />
            </span>
          )}
          {option.label}
        </button>
      );
    })}
  </div>
);

export const Progress = ({ value, tone = 'blue' }: { value: number; tone?: 'blue' | 'green' | 'amber' }) => {
  const tones = { blue: 'bg-primary', green: 'bg-positive', amber: 'bg-gold' };
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E8EB]">
      <div
        className={`h-full rounded-full ${tones[tone]} transition-all duration-500`}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
};

export const EmptyState = ({
  icon = 'inbox',
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-[#DDE1E6] bg-white/60 px-6 py-10 text-center">
    <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2F4F6] text-muted">
      <Icon name={icon} size={26} />
    </span>
    <p className="text-[14px] font-bold text-ink">{title}</p>
    {description && <p className="mt-1 break-keep text-[12px] font-medium leading-relaxed text-muted">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'max-w-lg',
  mobileSheet = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
  mobileSheet?: boolean;
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className={`fixed inset-0 z-[80] flex justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-6 ${
        mobileSheet ? 'items-end' : 'items-end'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[92svh] w-full flex-col overflow-hidden bg-white shadow-float animate-slide-up sm:max-h-[88vh] sm:rounded-panel ${
          width
        } ${mobileSheet ? 'rounded-t-panel' : 'rounded-t-panel sm:rounded-panel'}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F0F2F4] px-5 py-4">
          <div>
            <h3 className="text-[17px] font-extrabold tracking-tight text-ink">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[12px] font-medium text-muted">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="btn-ghost -mr-1 h-9 w-9 rounded-xl p-0" aria-label="닫기">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-[#F0F2F4] bg-white px-5 py-3.5 safe-bottom">{footer}</div>}
      </div>
    </div>
  );
};

export const Drawer = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  side = 'right',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  side?: 'right' | 'bottom';
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="닫기" onClick={onClose} className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1px]" />
      <div
        className={`absolute flex flex-col overflow-hidden bg-white shadow-float animate-slide-up ${
          side === 'right'
            ? 'inset-y-0 right-0 w-full max-w-[420px] sm:inset-y-3 sm:right-3 sm:rounded-panel'
            : 'inset-x-0 bottom-0 max-h-[85svh] rounded-t-panel'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F0F2F4] px-5 py-4">
          <div>
            <h3 className="text-[17px] font-extrabold tracking-tight text-ink">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[12px] font-medium text-muted">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="btn-ghost h-9 w-9 rounded-xl p-0" aria-label="닫기">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 safe-bottom">{children}</div>
      </div>
    </div>
  );
};

export const Toast = ({ message, tone = 'default' }: { message: string; tone?: 'default' | 'error' }) => (
  <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[120] flex justify-center px-4 lg:bottom-8">
    <div
      className={`animate-fade-in rounded-2xl px-4 py-2.5 text-[13px] font-bold text-white shadow-float ${
        tone === 'error' ? 'bg-negative' : 'bg-ink'
      }`}
    >
      {message}
    </div>
  </div>
);

export function useToast() {
  const [toast, setToast] = useState<{ message: string; tone: 'default' | 'error' } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((message: string, tone: 'default' | 'error' = 'default') => {
    setToast({ message, tone });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);
  const node = toast ? <Toast message={toast.message} tone={toast.tone} /> : null;
  return { show, node };
}

export const Avatar = ({ name, size = 36 }: { name: string; size?: number }) => {
  const palette = ['#E8F3FF', '#E7F8EF', '#FFF6E5', '#F1EBFF', '#FFF0F2', '#E8F7F9'];
  const ink = ['#1B64DA', '#0E9F5B', '#B26B00', '#7A3DE0', '#D62F3E', '#0C7C8A'];
  const index = Math.abs(Array.from(name).reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) % palette.length;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold"
      style={{ width: size, height: size, background: palette[index], color: ink[index], fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {name?.slice(0, 1) || '?'}
    </span>
  );
};

export const Field = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <label className="block">
    <span className="label">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[11px] font-medium text-muted">{hint}</span>}
  </label>
);

export const Money = ({ value, signed = false, className = '' }: { value: number; signed?: boolean; className?: string }) => (
  <span className={`tabular ${className}`}>
    {signed && value > 0 ? '+' : ''}
    {Number(value || 0).toLocaleString('ko-KR')}
    <span className="ml-0.5 text-[0.82em] font-bold">원</span>
  </span>
);
