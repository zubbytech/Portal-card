import { PORTALCARD_REGISTRY_ABI } from './contractAbi';
import { PORTALDOT_LINKS } from './wallet';

export interface RecordCardParams {
  contractAddress: string;
  senderAddress: string;
  signer: unknown;
  token: string;
  amount: string;
  network: string;
  customAbi?: Record<string, unknown> | null;
}

export interface RecordCardResult {
  txHash: string;
  blockHash?: string;
  explorerUrl: string;
}

export async function recordCardOnPortaldot({
  contractAddress,
  senderAddress,
  signer,
  token,
  amount,
  network,
  customAbi,
}: RecordCardParams): Promise<RecordCardResult> {
  const [{ ApiPromise, WsProvider }, { ContractPromise }] = await Promise.all([
    import('@polkadot/api'),
    import('@polkadot/api-contract'),
  ]);

  const provider = new WsProvider(PORTALDOT_LINKS.mainnetRpc);
  const api = await ApiPromise.create({ provider });

  try {
    const abi = customAbi || PORTALCARD_REGISTRY_ABI;
    const contract = new ContractPromise(api, abi, contractAddress);

    const recordMethod = contract.query.recordCard || contract.query['record_card'];
    const txMethod = contract.tx.recordCard || contract.tx['record_card'];

    if (!recordMethod || !txMethod) {
      throw new Error('Contract ABI does not contain record_card.');
    }

    const dryRun = await recordMethod(
      senderAddress,
      { gasLimit: -1, storageDepositLimit: null },
      token,
      amount,
      network,
    );

    if (dryRun.result.isErr) {
      throw new Error('Contract simulation failed. Ensure account has POT for gas.');
    }

    const tx = txMethod(
      {
        gasLimit: dryRun.gasRequired,
        storageDepositLimit: null,
      },
      token,
      amount,
      network,
    );

    return await new Promise<RecordCardResult>((resolve, reject) => {
      let unsub: (() => void) | undefined;

      tx.signAndSend(
        senderAddress,
        { signer: signer as never },
        (result) => {
          if (result.dispatchError) {
            if (unsub) unsub();
            reject(new Error(result.dispatchError.toString()));
            return;
          }

          if (result.status.isInBlock || result.status.isFinalized) {
            const txHash = result.txHash.toHex();
            const blockHash = result.status.isInBlock
              ? result.status.asInBlock.toHex()
              : result.status.asFinalized.toHex();
            if (unsub) unsub();
            resolve({
              txHash,
              blockHash,
              explorerUrl: `https://portalscan.portaldot.io/extrinsics/${txHash}`,
            });
          }
        },
      )
        .then((u) => {
          unsub = u;
        })
        .catch((err) => {
          reject(err instanceof Error ? err : new Error('Transaction rejected.'));
        });
    });
  } finally {
    await api.disconnect();
  }
}
