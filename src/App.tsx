import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Download,
  Share2,
  Upload,
  Wallet,
  RefreshCw,
  ExternalLink,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { BridgeCardPreview } from './components/BridgeCardPreview';
import { WalletModal } from './components/WalletModal';
import { exportPortalCardPng } from './lib/cardExport';
import { recordCardOnPortaldot } from './lib/contract';
import {
  PORTALDOT_LINKS,
  formatShortAddress,
  isValidPolkadotOrEvmAddress,
} from './lib/wallet';
import type {
  BridgeScanResult,
  BridgeTransfer,
  CardTheme,
  MaskStyle,
  WalletAccount,
} from './types/portal';

const SAMPLE_ADDRESS = '5GbDzpGmhuPGE7WPgBRrBt5BWJarvhPpLu2engiy16ukYdMT';
const ENV_CONTRACT_ADDRESS =
  (import.meta.env.VITE_PORTALCARD_CONTRACT_ADDRESS as string | undefined)?.trim() || '';

const DEFAULT_TRANSFERS: BridgeTransfer[] = [
  {
    id: 'preview-wxblp',
    token: 'WXBLP',
    amount: '250.00',
    network: 'Portaldot iBridge',
    source: 'preview',
  },
  {
    id: 'preview-dot',
    token: 'DOT',
    amount: '48.50',
    network: 'Portaldot iBridge',
    source: 'preview',
  },
];

// Clean crisp SVG data-URI avatar presets (no external URLs)
const AVATAR_PRESETS = [
  `data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#18181B"/><circle cx="60" cy="46" r="20" fill="#E6007A"/><path d="M26 106c4-20 18-30 34-30s30 10 34 30" fill="#FFFFFF"/></svg>',
  )}`,
  `data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#F4F4F5"/><circle cx="60" cy="60" r="34" fill="#E6007A"/><circle cx="60" cy="60" r="14" fill="#FFFFFF"/></svg>',
  )}`,
  `data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#230C1B"/><polygon points="60,22 96,92 24,92" fill="#FF4D9E"/></svg>',
  )}`,
];

export default function App() {
  const [account, setAccount] = useState<WalletAccount | null>(null);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);

  const [scanResult, setScanResult] = useState<BridgeScanResult | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  const [displayName, setDisplayName] = useState('Alex Rivera');
  const [avatarUrl, setAvatarUrl] = useState(AVATAR_PRESETS[0]);
  const [maskStyle, setMaskStyle] = useState<MaskStyle>('asterisks');
  const [theme, setTheme] = useState<CardTheme>('obsidian');
  const [selectedTransferId, setSelectedTransferId] = useState('preview-wxblp');

  const [quickAddress, setQuickAddress] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState('');

  // On-chain ink! contract state
  const [contractAddress, setContractAddress] = useState<string>(() => {
    if (ENV_CONTRACT_ADDRESS) return ENV_CONTRACT_ADDRESS;
    try {
      return localStorage.getItem('portalcard_contract_address') || '';
    } catch {
      return '';
    }
  });
  const [contractInput, setContractInput] = useState(contractAddress);
  const [contractSaved, setContractSaved] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedTxUrl, setRecordedTxUrl] = useState('');
  const [recordError, setRecordError] = useState('');

  const activeAddress = account?.address || SAMPLE_ADDRESS;
  const availableTransfers = scanResult?.transfers.length
    ? scanResult.transfers
    : DEFAULT_TRANSFERS;

  const activeTransfer = useMemo(() => {
    return (
      availableTransfers.find((t) => t.id === selectedTransferId) || availableTransfers[0]
    );
  }, [availableTransfers, selectedTransferId]);

  useEffect(() => {
    if (
      availableTransfers.length > 0 &&
      !availableTransfers.some((t) => t.id === selectedTransferId)
    ) {
      setSelectedTransferId(availableTransfers[0].id);
    }
  }, [availableTransfers, selectedTransferId]);

  const runBridgeScan = async (addressToScan: string) => {
    setIsScanning(true);
    setScanError('');
    try {
      const response = await fetch('/api/scan-bridge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: addressToScan }),
      });
      const data = (await response.json()) as BridgeScanResult & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Could not scan address.');
      }
      setScanResult(data);
      if (data.transfers.length > 0) {
        setSelectedTransferId(data.transfers[0].id);
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to scan bridge activity.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSelectAccount = (selected: WalletAccount) => {
    setAccount(selected);
    setRecordedTxUrl('');
    setRecordError('');
    if (selected.name) {
      setDisplayName(selected.name);
    }
    void runBridgeScan(selected.address);
  };

  const handleQuickScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickAddress.trim();
    if (!isValidPolkadotOrEvmAddress(trimmed)) {
      setScanError('Enter a valid Portaldot / Polkadot (SS58) or EVM (0x) address.');
      return;
    }
    const manualAccount: WalletAccount = {
      address: trimmed,
      source: 'Address Scan',
      kind: trimmed.startsWith('0x') ? 'evm' : 'substrate',
    };
    setAccount(manualAccount);
    setRecordedTxUrl('');
    setRecordError('');
    void runBridgeScan(trimmed);
  };

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadCard = async () => {
    setIsExporting(true);
    setExportNotice('');
    try {
      const blob = await exportPortalCardPng({
        displayName,
        address: activeAddress,
        avatarUrl,
        transfer: activeTransfer,
        theme,
        maskStyle,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `portalcard-${activeTransfer.token.toLowerCase()}.png`;
      anchor.click();
      URL.revokeObjectURL(url);
      setExportNotice('Card downloaded. Attach it to your X post.');
    } catch {
      setExportNotice('Unable to generate PNG image.');
    } finally {
      setIsExporting(false);
    }
  };

  const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `I just bridged ${activeTransfer.amount} ${activeTransfer.token} on the Portaldot iBridge network. Created my card on PortalCard.`,
  )}`;

  const handleShareOnX = async () => {
    await handleDownloadCard();
    const link = document.createElement('a');
    link.href = xShareUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  };

  const handleRecordOnChain = async () => {
    if (!account || account.kind !== 'substrate' || !account.signer) {
      setRecordError('Connect Portaldot Wallet extension to sign an on-chain transaction.');
      return;
    }
    if (!contractAddress) {
      setRecordError('Add your deployed PortalCard ink! contract address below first.');
      return;
    }

    setIsRecording(true);
    setRecordError('');
    setRecordedTxUrl('');
    try {
      const result = await recordCardOnPortaldot({
        contractAddress,
        senderAddress: account.address,
        signer: account.signer,
        token: activeTransfer.token,
        amount: activeTransfer.amount,
        network: activeTransfer.network,
      });
      setRecordedTxUrl(result.explorerUrl);
    } catch (err) {
      setRecordError(
        err instanceof Error ? err.message : 'Unable to record card on Portaldot Mainnet.',
      );
    } finally {
      setIsRecording(false);
    }
  };

  const handleSaveContractAddress = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = contractInput.trim();
    setContractAddress(cleaned);
    try {
      localStorage.setItem('portalcard_contract_address', cleaned);
    } catch {
      // Ignore storage errors
    }
    setContractSaved(true);
    setTimeout(() => setContractSaved(false), 2000);
  };

  const canRecordOnChain = Boolean(
    account?.kind === 'substrate' && account?.signer && contractAddress,
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F8] text-slate-900">
      {/* Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-zinc-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#studio"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            PortalCard
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#studio"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Card Studio
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#portaldot-links"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Portaldot Links
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setIsWalletModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E6007A] text-white text-sm font-semibold hover:bg-[#c8006a] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E6007A]"
          >
            <Wallet className="w-4 h-4" />
            {account ? formatShortAddress(account.address) : 'Connect Wallet'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <section id="studio" className="max-w-6xl mx-auto px-6 py-10 sm:py-14">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Column: Simple Controls */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                  Your Portaldot Bridge Card
                </h1>
                <p className="mt-2.5 text-base text-slate-600">
                  Connect your Portaldot wallet, verify your bridge transfer, and share your card on X.
                </p>
              </div>

              {/* Wallet Status or Quick Address Scan */}
              {!account ? (
                <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-4">
                  <button
                    type="button"
                    onClick={() => setIsWalletModalOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
                  >
                    <Wallet className="w-4 h-4" />
                    Connect Portaldot Wallet
                  </button>

                  <form onSubmit={handleQuickScanSubmit} className="space-y-2">
                    <label
                      htmlFor="quick-address-input"
                      className="block text-xs font-medium text-slate-500"
                    >
                      Or paste an address to scan
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="quick-address-input"
                        type="text"
                        value={quickAddress}
                        onChange={(e) => setQuickAddress(e.target.value)}
                        placeholder="5GbDzpGm... or 0x..."
                        className="flex-1 min-w-0 rounded-xl border border-zinc-300 px-3 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E6007A]"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl border border-zinc-300 bg-white text-sm font-semibold text-slate-900 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        Scan
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-zinc-200 px-5 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">
                      {account.source} · {scanResult?.verified ? 'Bridge Verified' : 'Preview Mode'}
                    </p>
                    <p className="mt-0.5 text-sm font-mono font-medium text-slate-900 truncate">
                      {formatShortAddress(account.address)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={() => void runBridgeScan(account.address)}
                      aria-label="Rescan bridge transfers"
                      className="p-2 rounded-xl border border-zinc-200 text-slate-700 hover:bg-zinc-50 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccount(null);
                        setScanResult(null);
                        setRecordedTxUrl('');
                        setRecordError('');
                      }}
                      className="px-3 py-1.5 rounded-xl border border-zinc-200 text-xs font-semibold text-slate-700 hover:bg-zinc-50 transition-colors whitespace-nowrap"
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
              )}

              {scanError && <p className="text-xs font-medium text-red-600">{scanError}</p>}

              {scanResult?.statusNote && (
                <p className="text-xs text-slate-500">{scanResult.statusNote}</p>
              )}

              {/* Card Personalization */}
              <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-5">
                <div>
                  <label
                    htmlFor="display-name-input"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Name on Card
                  </label>
                  <input
                    id="display-name-input"
                    type="text"
                    maxLength={32}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="mt-1.5 w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E6007A]"
                  />
                </div>

                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Profile Picture
                  </span>
                  <div className="mt-2 flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-300 bg-white text-xs font-semibold text-slate-900 hover:bg-zinc-50 cursor-pointer transition-colors whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        className="sr-only"
                      />
                    </label>

                    <div className="flex items-center gap-2">
                      {AVATAR_PRESETS.map((preset, index) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAvatarUrl(preset)}
                          aria-label={`Use avatar style ${index + 1}`}
                          className={`w-9 h-9 rounded-xl overflow-hidden border transition-all ${
                            avatarUrl === preset
                              ? 'border-[#E6007A] ring-2 ring-[#E6007A]/20'
                              : 'border-zinc-200 hover:border-zinc-400'
                          }`}
                        >
                          <img
                            src={preset}
                            alt={`Avatar preset ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div>
                    <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Bridged Token
                    </span>
                    <div className="flex rounded-xl bg-zinc-100 p-1">
                      {availableTransfers.slice(0, 2).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedTransferId(item.id)}
                          className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            activeTransfer.id === item.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {item.token}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Address Mask
                    </span>
                    <div className="flex rounded-xl bg-zinc-100 p-1">
                      <button
                        type="button"
                        onClick={() => setMaskStyle('asterisks')}
                        className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          maskStyle === 'asterisks'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Asterisks
                      </button>
                      <button
                        type="button"
                        onClick={() => setMaskStyle('blur')}
                        className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          maskStyle === 'blur'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Blur
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Collectible Card + Share Actions */}
            <div className="lg:col-span-7 space-y-5">
              <BridgeCardPreview
                displayName={displayName}
                address={activeAddress}
                avatarUrl={avatarUrl}
                transfer={activeTransfer}
                theme={theme}
                maskStyle={maskStyle}
              />

              {/* Finish Swatches & Share Buttons */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500 mr-1">Card style</span>
                  {(
                    [
                      { id: 'obsidian', label: 'Obsidian', swatch: 'bg-[#111318]' },
                      {
                        id: 'porcelain',
                        label: 'Porcelain',
                        swatch: 'bg-white border border-zinc-300',
                      },
                      { id: 'rosewood', label: 'Rosewood', swatch: 'bg-[#3B112B]' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTheme(item.id)}
                      aria-label={`${item.label} card finish`}
                      className={`w-7 h-7 rounded-full transition-transform ${item.swatch} ${
                        theme === item.id ? 'ring-2 ring-[#E6007A] ring-offset-2' : ''
                      }`}
                    />
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {canRecordOnChain && (
                    <button
                      type="button"
                      disabled={isRecording}
                      onClick={() => void handleRecordOnChain()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm font-semibold text-slate-900 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#E6007A]" />
                      {isRecording ? 'Recording...' : 'Record On-Chain'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleDownloadCard()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm font-semibold text-slate-900 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    Download PNG
                  </button>

                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleShareOnX()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#E6007A] text-white text-sm font-semibold hover:bg-[#c8006a] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Share2 className="w-4 h-4" />
                    Share on X
                  </button>
                </div>
              </div>

              {(exportNotice || recordError || recordedTxUrl) && (
                <div className="space-y-1 text-right text-xs">
                  {exportNotice && <p className="text-slate-600">{exportNotice}</p>}
                  {recordError && <p className="font-medium text-red-600">{recordError}</p>}
                  {recordedTxUrl && (
                    <p className="text-slate-700">
                      Recorded on Portaldot Mainnet ·{' '}
                      <a
                        href={recordedTxUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#E6007A] hover:underline"
                      >
                        View transaction
                      </a>
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-zinc-200 bg-white">
          <div className="max-w-6xl mx-auto px-6 py-12">
            <div className="grid md:grid-cols-3 gap-8">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">01. Connect Wallet</h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Link your Portaldot Wallet at the top, or paste an address to scan.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">02. Verify Bridge</h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  PortalCard scans Portaldot Bridge and iBridge transfers for your address.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">03. Share on X</h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Download your card image and post your bridge milestone directly to X.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Official Portaldot Wallet, Bridge & On-Chain Contract Setup */}
        <section id="portaldot-links" className="border-t border-zinc-200 bg-[#F7F7F8]">
          <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Portaldot Mainnet Contract &amp; Integrations
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Add your deployed PortalCard ink! contract address on Portaldot Mainnet to enable on-chain card recording.
                </p>
              </div>

              <form
                onSubmit={handleSaveContractAddress}
                className="flex w-full md:w-auto md:min-w-[420px] gap-2"
              >
                <input
                  type="text"
                  value={contractInput}
                  onChange={(e) => setContractInput(e.target.value)}
                  placeholder="Deployed ink! contract address (5...)"
                  className="flex-1 min-w-0 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E6007A]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {contractSaved ? (
                    <>
                      <Check className="w-4 h-4" />
                      Saved
                    </>
                  ) : (
                    'Save Contract'
                  )}
                </button>
              </form>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <a
                href={PORTALDOT_LINKS.extensionStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl bg-white border border-zinc-200 p-4 flex items-center justify-between gap-3 hover:border-[#E6007A] transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">Portaldot Wallet</p>
                  <p className="mt-0.5 text-xs text-slate-500">Chrome Web Store extension</p>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </a>

              <a
                href={PORTALDOT_LINKS.bridgeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl bg-white border border-zinc-200 p-4 flex items-center justify-between gap-3 hover:border-[#E6007A] transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">Portaldot Bridge</p>
                  <p className="mt-0.5 text-xs text-slate-500">bridge.portaldot.dev</p>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </a>

              <a
                href={PORTALDOT_LINKS.explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl bg-white border border-zinc-200 p-4 flex items-center justify-between gap-3 hover:border-[#E6007A] transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">Portaldot Explorer</p>
                  <p className="mt-0.5 text-xs text-slate-500">scanner-live-v3.portaldot.dev</p>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>PortalCard · Built for the Portaldot &amp; iBridge community</span>
          <span>Half-masked addresses protect wallet privacy on social posts</span>
        </div>
      </footer>

      <WalletModal
        isOpen={isWalletModalOpen}
        onClose={() => setIsWalletModalOpen(false)}
        onSelectAccount={handleSelectAccount}
      />
    </div>
  );
}
