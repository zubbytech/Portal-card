export type SupportedToken = 'WXBLP' | 'DOT' | 'POT' | 'WPOT';
export type MaskStyle = 'asterisks' | 'blur';
export type CardTheme = 'obsidian' | 'porcelain' | 'rosewood';

export interface WalletAccount {
  address: string;
  name?: string;
  source: string;
  kind: 'substrate' | 'evm';
  signer?: unknown;
}

export interface BridgeTransfer {
  id: string;
  token: SupportedToken;
  amount: string;
  network: string;
  txHash?: string;
  timestamp?: string;
  source: 'live' | 'preview';
}

export interface BridgeScanResult {
  address: string;
  verified: boolean;
  transfers: BridgeTransfer[];
  statusNote: string;
  endpointUsed?: string;
}

export interface CardState {
  displayName: string;
  avatarUrl: string;
  maskStyle: MaskStyle;
  theme: CardTheme;
  selectedTransferId: string;
}
