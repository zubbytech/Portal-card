# PortalCard — Portaldot iBridge Card Generator

PortalCard lets Portaldot users connect their **Portaldot Wallet**, verify their **Portaldot Bridge / iBridge** transfers, optionally record their card claim on-chain via an `ink!` smart contract on **Portaldot Mainnet**, and export a privacy-protected card image to share on X.

## Architecture

* **Frontend (`src/`):** React + TypeScript + Tailwind CSS
  * **Wallet Integration (`src/lib/wallet.ts`):** Connects directly to the official **Portaldot Wallet** browser extension (`portaldot extension` / `portaldot-extension` via `injectedWeb3`), plus `polkadot-js` and EVM wallets.
  * **On-Chain Registry (`src/lib/contract.ts`, `src/lib/contractAbi.ts`):** Uses `@polkadot/api` and `@polkadot/api-contract` over `wss://mainnet.portaldot.io` to call `record_card` on `PortalCardRegistry`.
  * **Card Exporter (`src/lib/cardExport.ts`):** Generates a 1200×675 PNG card with the user's display name, profile photo, half-masked wallet address (asterisks or blur), and bridged amount (`POT`, `WPOT`, `WXBLP`, or `DOT`).
* **Backend (`server.ts`):** Express server querying `https://bridge-api.portaldot.dev/api/config`, `https://scanner-live-v3-api.portaldot.dev`, and `https://scanapi.portaldot.io` (with native 14-decimal formatting for `POT`).
* **Smart Contract (`contracts/portalcard_registry/`):** `ink!` 4.3 contract storing verified bridge card records and tracking distinct wallet interactions on Portaldot Mainnet.

---

## 1. Build & Deploy the `ink!` Contract to Portaldot Mainnet

### Prerequisites
* Rust & [`cargo-contract`](https://use.ink/getting-started/setup): `cargo install cargo-contract --force`
* A funded **Portaldot Wallet** holding `POT` for gas (`wss://mainnet.portaldot.io`, SS58 format `42`, `14` decimals)

### Compile the Contract
```bash
cd contracts/portalcard_registry
cargo contract build --release
```
Compiled artifacts are written to `contracts/portalcard_registry/target/ink/`:
* `portalcard_registry.wasm`
* `portalcard_registry.json`

### Deploy via Portaldot Python SDK
```bash
pip install substrate-interface
export PORTALDOT_MNEMONIC="your twelve word mnemonic"
python3 scripts/deploy-contract.py
```

*(Alternatively, upload `portalcard_registry.wasm` and `portalcard_registry.json` through [Contracts UI](https://contracts-ui.substrate.io/) connected to custom RPC `wss://mainnet.portaldot.io`.)*

Once deployed, set `VITE_PORTALCARD_CONTRACT_ADDRESS=<your_contract_address>` in your environment or paste the contract address into the **Portaldot Mainnet Contract & Integrations** section in the app.

---

## 2. Run & Deploy the Web App

```bash
npm install
npm run build
npm start
```
The server runs on port `3000` (`node server.ts`).
