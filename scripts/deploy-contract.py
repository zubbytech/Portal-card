#!/usr/bin/env python3
"""
Deploy the compiled PortalCardRegistry ink! contract to Portaldot Mainnet.

Prerequisites:
  pip install substrate-interface
  cd contracts/portalcard_registry && cargo contract build --release

Usage:
  export PORTALDOT_MNEMONIC="your twelve word mnemonic ..."
  python3 scripts/deploy-contract.py
"""

import os
import sys
from pathlib import Path
from substrateinterface import ContractCode, Keypair, SubstrateInterface

RPC_URL = os.environ.get("PORTALDOT_RPC_URL", "wss://mainnet.portaldot.io")
MNEMONIC = os.environ.get("PORTALDOT_MNEMONIC", "").strip()

ROOT = Path(__file__).resolve().parent.parent
INK_DIR = ROOT / "contracts" / "portalcard_registry" / "target" / "ink"
METADATA_FILE = INK_DIR / "portalcard_registry.json"
WASM_FILE = INK_DIR / "portalcard_registry.wasm"


def main() -> None:
    if not MNEMONIC:
        print("Error: Set PORTALDOT_MNEMONIC in your environment before deploying.")
        sys.exit(1)

    if not METADATA_FILE.exists() or not WASM_FILE.exists():
        print("Error: Compiled contract files not found in:", INK_DIR)
        print("Run: cd contracts/portalcard_registry && cargo contract build --release")
        sys.exit(1)

    print(f"Connecting to {RPC_URL} ...")
    portaldot = SubstrateInterface(
        url=RPC_URL,
        ss58_format=42,
        type_registry_preset="default",
    )

    keypair = Keypair.create_from_mnemonic(MNEMONIC, ss58_format=42)
    print(f"Deploying from account: {keypair.ss58_address}")

    code = ContractCode.create_from_contract_files(
        metadata_file=str(METADATA_FILE),
        wasm_file=str(WASM_FILE),
        substrate=portaldot,
    )

    print("Submitting instantiate transaction to Portaldot Mainnet...")
    contract = code.deploy(
        keypair=keypair,
        endowment=0,
        gas_limit=1_000_000_000_000,
        constructor="new",
        args={},
        upload_code=True,
    )

    print("\nDeployment succeeded!")
    print(f"Contract Address: {contract.contract_address}")
    print(f"Explorer: https://portalscan.portaldot.io/accounts/{contract.contract_address}")
    print(
        f"\nNext: Set VITE_PORTALCARD_CONTRACT_ADDRESS={contract.contract_address} "
        "or paste it in the PortalCard app."
    )


if __name__ == "__main__":
    main()
