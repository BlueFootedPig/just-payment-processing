/** Compatibility exports; catalogs and issuer identifiers belong to each chain module. */
export type { StablecoinMetadata } from '../core/StablecoinMetadata';
export { ALGORAND_STABLECOINS, createAlgorandStablecoinPayment } from '../chains/algorand/algorandStablecoins';
export { SOLANA_STABLECOINS, createSolanaStablecoinPayment } from '../chains/solana/solanaStablecoins';
