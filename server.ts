import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const PORTALDOT_DECIMALS = 14;
const DEFAULT_BRIDGE_REGULATORY_ADDRESS =
  '5DFSpdFBFU1eXYUKf6887djpFAhrEuzgUEDHHb9ksi2javoo';

interface BridgeTransferRecord {
  id: string;
  token: 'WXBLP' | 'DOT' | 'POT' | 'WPOT';
  amount: string;
  network: string;
  txHash?: string;
  timestamp?: string;
  source: 'live' | 'preview';
}

interface PortaldotBridgeConfig {
  portaldot_regulatory_address?: string;
  bsc_regulatory_address?: string;
  bsc_token_symbol?: string;
  portaldot_ws_url?: string;
  portaldot_explorer_url?: string;
}

let cachedBridgeConfig: { data: PortaldotBridgeConfig; fetchedAt: number } | null = null;

function isValidAddress(address: string): boolean {
  const trimmed = address.trim();
  const isEvm = /^0x[a-fA-F0-9]{40}$/.test(trimmed);
  const isSubstrate = /^[1-9A-HJ-NP-Za-km-z]{45,50}$/.test(trimmed);
  return isEvm || isSubstrate;
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('172.16.') ||
      host.endsWith('.local')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function formatBaseUnits(rawBalance: string, decimals: number): string {
  try {
    const raw = BigInt(rawBalance);
    if (raw <= 0n) return '0';
    const divisor = 10n ** BigInt(decimals);
    const whole = raw / divisor;
    const remainder = raw % divisor;
    const fracStr = remainder.toString().padStart(decimals, '0').slice(0, 2);
    return `${whole.toLocaleString('en-US')}.${fracStr}`;
  } catch {
    const num = Number(rawBalance);
    if (!Number.isFinite(num) || num <= 0) return '0';
    return (num / 10 ** decimals).toFixed(2);
  }
}

async function getPortaldotBridgeConfig(): Promise<PortaldotBridgeConfig> {
  const now = Date.now();
  if (cachedBridgeConfig && now - cachedBridgeConfig.fetchedAt < 5 * 60 * 1000) {
    return cachedBridgeConfig.data;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch('https://bridge-api.portaldot.dev/api/config', {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (res.ok) {
      const data = (await res.json()) as PortaldotBridgeConfig;
      cachedBridgeConfig = { data, fetchedAt: now };
      return data;
    }
  } catch {
    // Fallback to known config
  } finally {
    clearTimeout(timeout);
  }

  return {
    portaldot_regulatory_address: DEFAULT_BRIDGE_REGULATORY_ADDRESS,
    bsc_token_symbol: 'WPOT',
  };
}

interface ScannerTransferItem {
  indexer?: {
    blockHeight?: number;
    blockHash?: string;
    blockTime?: number;
    extrinsicIndex?: number;
  };
  from?: string;
  to?: string;
  balance?: string;
  isNativeAsset?: boolean;
  assetSymbol?: string;
  decimals?: number;
}

async function queryPortaldotScanner(
  baseUrl: string,
  address: string,
  regulatoryAddress: string,
): Promise<BridgeTransferRecord[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(
      `${baseUrl}/accounts/${encodeURIComponent(address)}/transfers?page=0&page_size=25`,
      {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      },
    );
    if (!res.ok) return [];

    const json = (await res.json()) as { items?: ScannerTransferItem[] };
    const items = Array.isArray(json.items) ? json.items : [];
    if (!items.length) return [];

    // Prioritize transfers interacting with Portaldot Bridge regulatory address
    const bridgeItems = items.filter(
      (item) => item.to === regulatoryAddress || item.from === regulatoryAddress,
    );
    const chosen = bridgeItems.length > 0 ? bridgeItems : items;

    return chosen.slice(0, 4).map((item, idx) => {
      const isBridge =
        item.to === regulatoryAddress || item.from === regulatoryAddress;
      const decimals = item.decimals ?? PORTALDOT_DECIMALS;
      const symbolRaw = (item.assetSymbol || 'POT').toUpperCase();
      const token: BridgeTransferRecord['token'] =
        symbolRaw === 'WXBLP' || symbolRaw === 'DOT' || symbolRaw === 'WPOT'
          ? symbolRaw
          : 'POT';

      const blockHeight = item.indexer?.blockHeight;
      const extIdx = item.indexer?.extrinsicIndex;

      return {
        id:
          item.indexer?.blockHash ||
          `portaldot-${blockHeight ?? idx}-${extIdx ?? idx}`,
        token,
        amount: formatBaseUnits(item.balance || '0', decimals),
        network: isBridge ? 'Portaldot iBridge' : 'Portaldot Network',
        txHash: item.indexer?.blockHash,
        timestamp: item.indexer?.blockTime
          ? new Date(item.indexer.blockTime).toISOString()
          : undefined,
        source: 'live',
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function queryCustomBridgeEndpoint(
  endpoint: string,
  address: string,
): Promise<BridgeTransferRecord[]> {
  if (!isSafeExternalUrl(endpoint)) {
    throw new Error('Invalid or unsafe endpoint URL.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const targetUrl = endpoint.includes('{address}')
      ? endpoint.replace('{address}', encodeURIComponent(address))
      : `${endpoint.replace(/\/$/, '')}?address=${encodeURIComponent(address)}`;

    const res = await fetch(targetUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Endpoint returned status ${res.status}`);
    }

    const payload = (await res.json()) as Record<string, unknown>;
    const rawItems = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.transfers)
        ? payload.transfers
        : Array.isArray(payload.items)
          ? payload.items
          : Array.isArray(payload.data)
            ? payload.data
            : [];

    const parsed: BridgeTransferRecord[] = [];
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i] as Record<string, unknown>;
      const rawToken = String(item.token || item.symbol || 'WXBLP').toUpperCase();
      const token: BridgeTransferRecord['token'] =
        rawToken === 'DOT' || rawToken === 'POT' || rawToken === 'WPOT'
          ? rawToken
          : 'WXBLP';
      const amount = String(item.amount || item.value || '0');
      if (Number(amount) > 0) {
        parsed.push({
          id: String(item.id || item.txHash || `live-${i}`),
          token,
          amount,
          network: String(item.network || 'Portaldot iBridge'),
          txHash: item.txHash ? String(item.txHash) : undefined,
          timestamp: item.timestamp ? String(item.timestamp) : undefined,
          source: 'live',
        });
      }
    }

    return parsed;
  } finally {
    clearTimeout(timeout);
  }
}

async function queryPublicPolkadotTransfers(
  address: string,
): Promise<BridgeTransferRecord[]> {
  if (!/^[1-9A-HJ-NP-Za-km-z]{45,50}$/.test(address)) {
    return [];
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch('https://polkadot.api.subscan.io/api/v2/scan/transfers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        address,
        row: 5,
        page: 0,
      }),
      signal: controller.signal,
    });

    if (!res.ok) return [];

    const json = (await res.json()) as {
      data?: {
        transfers?: Array<{
          hash?: string;
          amount?: string;
          asset_symbol?: string;
          block_timestamp?: number;
        }>;
      };
    };

    const transfers = json?.data?.transfers || [];
    return transfers
      .filter((tx) => Number(tx.amount || 0) > 0)
      .slice(0, 3)
      .map((tx, idx) => ({
        id: tx.hash || `dot-${idx}`,
        token: (tx.asset_symbol?.toUpperCase() === 'WXBLP' ? 'WXBLP' : 'DOT') as
          | 'WXBLP'
          | 'DOT',
        amount: Number(tx.amount).toLocaleString('en-US', {
          maximumFractionDigits: 2,
        }),
        network: 'Polkadot Network',
        txHash: tx.hash,
        timestamp: tx.block_timestamp
          ? new Date(tx.block_timestamp * 1000).toISOString()
          : undefined,
        source: 'live',
      }));
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/scan-bridge', async (req, res) => {
    const rawAddress =
      typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    const customEndpoint =
      typeof req.body?.customEndpoint === 'string'
        ? req.body.customEndpoint.trim()
        : '';

    if (!rawAddress || !isValidAddress(rawAddress)) {
      res.status(400).json({
        error: 'Enter a valid Portaldot / Polkadot (SS58) or EVM (0x) wallet address.',
      });
      return;
    }

    try {
      let liveTransfers: BridgeTransferRecord[] = [];
      let endpointUsed: string | undefined;

      if (customEndpoint) {
        liveTransfers = await queryCustomBridgeEndpoint(customEndpoint, rawAddress);
        endpointUsed = customEndpoint;
      } else {
        const bridgeConfig = await getPortaldotBridgeConfig();
        const regulatoryAddr =
          bridgeConfig.portaldot_regulatory_address || DEFAULT_BRIDGE_REGULATORY_ADDRESS;

        const [v3Transfers, mainnetTransfers, polkadotTransfers] = await Promise.all([
          queryPortaldotScanner(
            'https://scanner-live-v3-api.portaldot.dev',
            rawAddress,
            regulatoryAddr,
          ),
          queryPortaldotScanner(
            'https://scanapi.portaldot.io',
            rawAddress,
            regulatoryAddr,
          ),
          queryPublicPolkadotTransfers(rawAddress),
        ]);

        liveTransfers =
          v3Transfers.length > 0
            ? v3Transfers
            : mainnetTransfers.length > 0
              ? mainnetTransfers
              : polkadotTransfers;
        endpointUsed = 'https://scanner-live-v3-api.portaldot.dev';
      }

      if (liveTransfers.length > 0) {
        const hasBridgeTx = liveTransfers.some((t) =>
          t.network.toLowerCase().includes('bridge'),
        );
        res.json({
          address: rawAddress,
          verified: true,
          transfers: liveTransfers,
          endpointUsed,
          statusNote: hasBridgeTx
            ? 'Verified Portaldot iBridge transfer found for this wallet.'
            : 'Verified on-chain transfer found for this wallet.',
        });
        return;
      }

      res.json({
        address: rawAddress,
        verified: false,
        transfers: [
          {
            id: 'preview-wxblp',
            token: 'WXBLP',
            amount: '250.00',
            network: 'Portaldot iBridge',
            source: 'preview',
          },
          {
            id: 'preview-pot',
            token: 'POT',
            amount: '150.00',
            network: 'Portaldot iBridge',
            source: 'preview',
          },
        ],
        endpointUsed,
        statusNote:
          'No completed Portaldot iBridge transfers found for this address yet. Showing card preview.',
      });
    } catch (err) {
      res.status(200).json({
        address: rawAddress,
        verified: false,
        transfers: [
          {
            id: 'preview-wxblp',
            token: 'WXBLP',
            amount: '250.00',
            network: 'Portaldot iBridge',
            source: 'preview',
          },
          {
            id: 'preview-pot',
            token: 'POT',
            amount: '150.00',
            network: 'Portaldot iBridge',
            source: 'preview',
          },
        ],
        statusNote:
          err instanceof Error
            ? `Bridge scan could not complete (${err.message}). Showing card preview.`
            : 'Could not reach bridge scanner. Showing card preview.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PortalCard server running on http://localhost:${PORT}`);
  });
}

startServer();
