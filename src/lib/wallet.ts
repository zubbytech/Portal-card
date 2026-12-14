import type { MaskStyle, WalletAccount } from '../types/portal';

export const PORTALDOT_LINKS = {
  extensionStoreUrl:
    'https://chromewebstore.google.com/detail/portaldot-extension/cpdecangbhmfijmlmjglfcocfpaojceo',
  bridgeUrl: 'https://bridge.portaldot.dev',
  bridgeApiUrl: 'https://bridge-api.portaldot.dev',
  explorerUrl: 'https://scanner-live-v3.portaldot.dev',
  docsUrl: 'https://portaldot-dev.readthedocs.io/en/latest/index.html',
  mainnetRpc: 'wss://mainnet.portaldot.io',
  v3Rpc: 'wss://live-v3-node.portaldot.dev',
};

interface InjectedAccount {
  address: string;
  meta?: {
    name?: string;
    source?: string;
  };
  name?: string;
}

interface EnabledExtension {
  accounts: {
    get: () => Promise<InjectedAccount[]>;
  };
  signer?: unknown;
}

interface InjectedExtension {
  enable?: (originName: string) => Promise<EnabledExtension>;
  connect?: (originName: string) => Promise<EnabledExtension>;
}

interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  isMetaMask?: boolean;
}

declare global {
  interface Window {
    injectedWeb3?: Record<string, InjectedExtension>;
    ethereum?: EthereumProvider;
  }
}

export interface DetectedWalletProvider {
  id: string;
  label: string;
  kind: 'substrate' | 'evm';
  isPortaldot?: boolean;
}

const KNOWN_LABELS: Record<string, string> = {
  'portaldot extension': 'Portaldot Wallet',
  'portaldot-extension': 'Portaldot Wallet',
  'portaldot-js': 'Portaldot Wallet',
  portaldot: 'Portaldot Wallet',
  'polkadot-js': 'Polkadot.js',
  talisman: 'Talisman',
  'subwallet-js': 'SubWallet',
  nova: 'Nova Wallet',
  fearless: 'Fearless Wallet',
};

const PORTALDOT_KEYS = new Set([
  'portaldot extension',
  'portaldot-extension',
  'portaldot-js',
  'portaldot',
]);

export function detectInstalledWallets(): DetectedWalletProvider[] {
  const providers: DetectedWalletProvider[] = [];
  const seenLabels = new Set<string>();

  if (typeof window !== 'undefined' && window.injectedWeb3) {
    const keys = Object.keys(window.injectedWeb3).sort((a, b) => {
      const aPortal = PORTALDOT_KEYS.has(a.toLowerCase()) ? 0 : 1;
      const bPortal = PORTALDOT_KEYS.has(b.toLowerCase()) ? 0 : 1;
      return aPortal - bPortal;
    });

    for (const key of keys) {
      const ext = window.injectedWeb3[key];
      if (!ext || (typeof ext.connect !== 'function' && typeof ext.enable !== 'function')) {
        continue;
      }
      const lower = key.toLowerCase();
      const label = KNOWN_LABELS[lower] || formatProviderName(key);
      if (PORTALDOT_KEYS.has(lower) && seenLabels.has(label)) {
        continue;
      }
      seenLabels.add(label);
      providers.push({
        id: key,
        label,
        kind: 'substrate',
        isPortaldot: PORTALDOT_KEYS.has(lower),
      });
    }
  }

  if (typeof window !== 'undefined' && window.ethereum) {
    providers.push({
      id: 'ethereum',
      label: window.ethereum.isMetaMask ? 'MetaMask (EVM)' : 'Browser EVM Wallet',
      kind: 'evm',
    });
  }

  return providers;
}

function formatProviderName(id: string): string {
  return id
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function connectWalletProvider(
  provider: DetectedWalletProvider,
): Promise<WalletAccount[]> {
  if (provider.kind === 'substrate') {
    const ext = window.injectedWeb3?.[provider.id];
    if (!ext) {
      throw new Error(`${provider.label} extension is not available.`);
    }

    const enabled =
      typeof ext.connect === 'function'
        ? await ext.connect('PortalCard')
        : typeof ext.enable === 'function'
          ? await ext.enable('PortalCard')
          : null;

    if (!enabled) {
      throw new Error(`${provider.label} did not return an active session.`);
    }

    const accounts = await enabled.accounts.get();
    if (!accounts.length) {
      throw new Error(`No accounts found in ${provider.label}.`);
    }

    return accounts.map((acc) => ({
      address: acc.address,
      name: acc.name || acc.meta?.name || undefined,
      source: provider.label,
      kind: 'substrate',
      signer: enabled.signer,
    }));
  }

  if (!window.ethereum) {
    throw new Error('No EVM wallet provider detected.');
  }

  const accounts = (await window.ethereum.request({
    method: 'eth_requestAccounts',
  })) as string[];

  if (!accounts || accounts.length === 0) {
    throw new Error('No EVM account selected.');
  }

  return accounts.map((addr) => ({
    address: addr,
    source: provider.label,
    kind: 'evm',
  }));
}

export function isValidPolkadotOrEvmAddress(value: string): boolean {
  const trimmed = value.trim();
  const isEvm = /^0x[a-fA-F0-9]{40}$/.test(trimmed);
  const isSubstrate = /^[1-9A-HJ-NP-Za-km-z]{45,50}$/.test(trimmed);
  return isEvm || isSubstrate;
}

export function splitMaskedAddress(address: string, style: MaskStyle): {
  visibleHalf: string;
  maskedHalf: string;
  isBlur: boolean;
} {
  const clean = address.trim();
  if (!clean) {
    return { visibleHalf: '', maskedHalf: '', isBlur: false };
  }

  const midpoint = Math.ceil(clean.length / 2);
  const visibleHalf = clean.slice(0, midpoint);
  const secondHalf = clean.slice(midpoint);

  if (style === 'blur') {
    return {
      visibleHalf,
      maskedHalf: secondHalf,
      isBlur: true,
    };
  }

  return {
    visibleHalf,
    maskedHalf: '*'.repeat(secondHalf.length),
    isBlur: false,
  };
}

export function formatShortAddress(address: string): string {
  const clean = address.trim();
  if (clean.length <= 12) return clean;
  return `${clean.slice(0, 6)}...${clean.slice(-4)}`;
}
