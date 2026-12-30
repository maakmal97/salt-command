/* engine/vault-check.mjs: the check that a new ID's draft is the one the vault recorded. Written in engine-rs/src/port/vault_check.rs,
 * asked here (engine/wasm.mjs). */
import { faces } from "./wasm.mjs";
export const { verifiedVaultRegistration } = faces("vault-check");
