import type { BridgeTransfer, CardTheme, MaskStyle } from '../types/portal';
import { splitMaskedAddress } from '../lib/wallet';

interface BridgeCardPreviewProps {
  displayName: string;
  address: string;
  avatarUrl: string;
  transfer: BridgeTransfer;
  theme: CardTheme;
  maskStyle: MaskStyle;
}

const THEME_CLASSES: Record<
  CardTheme,
  {
    wrapper: string;
    primaryText: string;
    mutedText: string;
    divider: string;
    avatarBg: string;
    glow: string;
  }
> = {
  obsidian: {
    wrapper:
      'bg-gradient-to-br from-[#111318] to-[#1B1E26] border-[#2A2E39] shadow-lg shadow-slate-900/15',
    primaryText: 'text-white',
    mutedText: 'text-zinc-400',
    divider: 'border-[#2A2E39]',
    avatarBg: 'bg-white/10 text-white',
    glow: 'from-[#E6007A]/20',
  },
  porcelain: {
    wrapper:
      'bg-gradient-to-br from-white to-[#F3F4F6] border-zinc-200 shadow-lg shadow-slate-900/5',
    primaryText: 'text-slate-900',
    mutedText: 'text-slate-500',
    divider: 'border-zinc-200',
    avatarBg: 'bg-slate-100 text-slate-900',
    glow: 'from-[#E6007A]/10',
  },
  rosewood: {
    wrapper:
      'bg-gradient-to-br from-[#230C1B] to-[#3B112B] border-[#5E1E44] shadow-lg shadow-[#230C1B]/25',
    primaryText: 'text-white',
    mutedText: 'text-pink-200/80',
    divider: 'border-[#5E1E44]',
    avatarBg: 'bg-white/10 text-white',
    glow: 'from-[#FF4D9E]/25',
  },
};

export function BridgeCardPreview({
  displayName,
  address,
  avatarUrl,
  transfer,
  theme,
  maskStyle,
}: BridgeCardPreviewProps) {
  const styles = THEME_CLASSES[theme];
  const { visibleHalf, maskedHalf, isBlur } = splitMaskedAddress(address, maskStyle);
  const safeName = displayName.trim() || 'Portaldot Explorer';
  const initial = safeName[0]?.toUpperCase() || 'P';

  return (
    <div
      className={`relative w-full aspect-[16/9] rounded-2xl border p-6 sm:p-8 flex flex-col justify-between overflow-hidden transition-colors duration-200 ${styles.wrapper}`}
    >
      {/* Subtle corner accent radial gradient */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-radial ${styles.glow} to-transparent blur-2xl`}
      />

      {/* Header */}
      <div className="relative flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full bg-[#E6007A] shrink-0"
          />
          <span className={`text-base sm:text-lg font-bold tracking-tight ${styles.primaryText}`}>
            PortalCard
          </span>
        </div>

        <span className={`text-xs sm:text-sm font-medium whitespace-nowrap ${styles.mutedText}`}>
          {transfer.network} · {transfer.source === 'live' ? 'Verified' : 'Preview'}
        </span>
      </div>

      {/* Identity Row */}
      <div className="relative flex items-center gap-4 sm:gap-5 my-auto py-2">
        <div
          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center font-bold text-2xl ${styles.avatarBg}`}
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={`${safeName} profile`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{initial}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3
            className={`text-xl sm:text-3xl font-bold tracking-tight truncate ${styles.primaryText}`}
          >
            {safeName}
          </h3>

          <p
            className={`mt-1 font-mono text-xs sm:text-sm tracking-tight break-all sm:break-normal sm:truncate ${styles.mutedText}`}
            aria-label="Partially masked wallet address"
          >
            <span>{visibleHalf}</span>
            <span className={isBlur ? 'blur-[4px] select-none' : ''}>{maskedHalf}</span>
          </p>
        </div>
      </div>

      {/* Bridged Amount Footer */}
      <div className={`relative pt-4 sm:pt-5 border-t flex items-end justify-between gap-4 ${styles.divider}`}>
        <div>
          <p className={`text-xs sm:text-sm font-medium ${styles.mutedText}`}>
            Bridged into Portaldot
          </p>
          <p
            className={`mt-0.5 text-2xl sm:text-4xl font-bold tracking-tight tabular-nums ${styles.primaryText}`}
          >
            {transfer.amount} {transfer.token}
          </p>
        </div>

        <p className={`text-xs sm:text-sm font-medium whitespace-nowrap ${styles.mutedText}`}>
          Portaldot iBridge
        </p>
      </div>
    </div>
  );
}
