import { useEffect, useState, type FormEvent } from 'react';
import { Wallet, X, ArrowRight, ExternalLink } from 'lucide-react';
import {
  PORTALDOT_LINKS,
  connectWalletProvider,
  detectInstalledWallets,
  isValidPolkadotOrEvmAddress,
  type DetectedWalletProvider,
} from '../lib/wallet';
import type { WalletAccount } from '../types/portal';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAccount: (account: WalletAccount) => void;
}

export function WalletModal({
  isOpen,
  onClose,
  onSelectAccount,
}: WalletModalProps) {
  const [providers, setProviders] = useState<DetectedWalletProvider[]>([]);
  const [accounts, setAccounts] = useState<WalletAccount[]>([]);
  const [manualAddress, setManualAddress] = useState('');
  const [error, setError] = useState('');
  const [connectingId, setConnectingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setProviders(detectInstalledWallets());
      setError('');
      setAccounts([]);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const hasPortaldotWallet = providers.some((p) => p.isPortaldot);

  const handleConnectProvider = async (provider: DetectedWalletProvider) => {
    setError('');
    setConnectingId(provider.id);
    try {
      const found = await connectWalletProvider(provider);
      if (found.length === 1) {
        onSelectAccount(found[0]);
        onClose();
      } else {
        setAccounts(found);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect wallet.');
    } finally {
      setConnectingId(null);
    }
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = manualAddress.trim();
    if (!isValidPolkadotOrEvmAddress(trimmed)) {
      setError('Enter a valid Portaldot / Polkadot (SS58) or EVM (0x) address.');
      return;
    }

    onSelectAccount({
      address: trimmed,
      source: 'Address Scan',
      kind: trimmed.startsWith('0x') ? 'evm' : 'substrate',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-zinc-200 p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <h2 id="wallet-modal-title" className="text-lg font-bold text-slate-900">
            Connect Portaldot Wallet
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet dialog"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-1.5 text-sm text-slate-600">
          Connect Portaldot Wallet or paste any address to scan your bridge transfer.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {accounts.length > 0 ? (
          <div className="mt-5 space-y-2">
            <p className="text-xs font-semibold text-slate-500">Select an account</p>
            {accounts.map((acc) => (
              <button
                key={acc.address}
                type="button"
                onClick={() => {
                  onSelectAccount(acc);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-zinc-200 px-4 py-3 text-left hover:border-[#E6007A] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {acc.name || acc.source}
                  </p>
                  <p className="text-xs font-mono text-slate-500 truncate">{acc.address}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {providers.length > 0 && (
              <div className="space-y-2">
                {providers.map((provider) => (
                  <button
                    key={provider.id}
                    type="button"
                    disabled={connectingId === provider.id}
                    onClick={() => handleConnectProvider(provider)}
                    className="w-full flex items-center justify-between rounded-xl border border-zinc-200 px-4 py-3 text-sm font-semibold text-slate-900 hover:border-[#E6007A] hover:bg-zinc-50 transition-colors disabled:opacity-60"
                  >
                    <span className="flex items-center gap-2.5">
                      <Wallet className="w-4 h-4 text-[#E6007A]" />
                      {provider.label}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {connectingId === provider.id ? 'Connecting...' : 'Connect'}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!hasPortaldotWallet && (
              <a
                href={PORTALDOT_LINKS.extensionStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between rounded-xl bg-zinc-50 border border-zinc-200 px-4 py-3 text-xs font-medium text-slate-700 hover:border-[#E6007A] hover:text-slate-900 transition-colors"
              >
                <span>Install Portaldot Wallet Extension</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>
            )}

            <div className="pt-2 border-t border-zinc-200">
              <form onSubmit={handleManualSubmit} className="space-y-2.5">
                <label
                  htmlFor="manual-wallet-address"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Scan by wallet address
                </label>
                <div className="flex gap-2">
                  <input
                    id="manual-wallet-address"
                    type="text"
                    value={manualAddress}
                    onChange={(e) => setManualAddress(e.target.value)}
                    placeholder="5GbDzpGm... or 0x..."
                    className="flex-1 min-w-0 rounded-xl border border-zinc-300 px-3.5 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E6007A]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Scan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
