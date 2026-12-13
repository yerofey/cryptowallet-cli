import { beginCell, Cell, contractAddress, type Address } from '@ton/core';
import {
  WalletContractV1R1,
  WalletContractV1R2,
  WalletContractV1R3,
  WalletContractV2R1,
  WalletContractV2R2,
  WalletContractV3R1,
  WalletContractV3R2,
  WalletContractV4,
} from '@ton/ton';

const LEGACY_WALLET_CONTRACTS = new Map<string, {
  create(options: { workchain: number; publicKey: Buffer }): { address: Address };
}>([
  ['simpler1', WalletContractV1R1],
  ['simpler2', WalletContractV1R2],
  ['simpler3', WalletContractV1R3],
  ['v2r1', WalletContractV2R1],
  ['v2r2', WalletContractV2R2],
  ['v3r1', WalletContractV3R1],
  ['v3r2', WalletContractV3R2],
  ['v4r2', WalletContractV4],
]);

/*!
 * Public V4R1 code cell from TonWeb 0.0.66. Its hash matches the published V4R1 hash:
 * 64dd54805522c5be8a9db59cea0105ccf0d08786ca79beb8cb79e880a8d7322d
 * https://docs.ton.org/contracts/standard/wallets/v4
 *
 * MIT License
 *
 * Copyright (c) 2023 toncenter
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const WALLET_V4R1_CODE = Cell.fromBase64(
  'te6cckECFQEAAvUAART/APSkE/S88sgLAQIBIAIDAgFIBAUE+PKDCNcYINMf0x/THwL4I7vyY+1E0NMf0x/T//QE0VFDuvKh' +
  'UVG68qIF+QFUEGT5EPKj+AAkpMjLH1JAyx9SMMv/UhD0AMntVPgPAdMHIcAAn2xRkyDXSpbTB9QC+wDoMOAhwAHjACHAAuMA' +
  'AcADkTDjDQOkyMsfEssfy/8REhMUA+7QAdDTAwFxsJFb4CHXScEgkVvgAdMfIYIQcGx1Z70ighBibG5jvbAighBkc3RyvbCS' +
  'XwPgAvpAMCD6RAHIygfL/8nQ7UTQgQFA1yH0BDBcgQEI9ApvoTGzkl8F4ATTP8glghBwbHVnupEx4w0kghBibG5juuMABAYH' +
  'CAIBIAkKAFAB+gD0BDCCEHBsdWeDHrFwgBhQBcsFJ88WUAP6AvQAEstpyx9SEMs/AFL4J28ighBibG5jgx6xcIAYUAXLBSfP' +
  'FiT6AhTLahPLH1Iwyz8B+gL0AACSghBkc3Ryuo41BIEBCPRZMO1E0IEBQNcgyAHPFvQAye1UghBkc3Rygx6xcIAYUATLBVjP' +
  'FiL6AhLLassfyz+UEDRfBOLJgED7AAIBIAsMAFm9JCtvaiaECAoGuQ+gIYRw1AgIR6STfSmRDOaQPp/5g3gSgBt4EBSJhxWf' +
  'MYQCAVgNDgARuMl+1E0NcLH4AD2ynftRNCBAUDXIfQEMALIygfL/8nQAYEBCPQKb6ExgAgEgDxAAGa3OdqJoQCBrkOuF/8AA' +
  'Ga8d9qJoQBBrkOuFj8AAbtIH+gDU1CL5AAXIygcVy//J0Hd0gBjIywXLAiLPFlAF+gIUy2sSzMzJcfsAyEAUgQEI9FHypwIA' +
  'bIEBCNcYyFQgJYEBCPRR8qeCEG5vdGVwdIAYyMsFywJQBM8WghAF9eEA+gITy2oSyx/JcfsAAgBygQEI1xgwUgKBAQj0WfKn' +
  '+CWCEGRzdHJwdIAYyMsFywJQBc8WghAF9eEA+gIUy2oTyx8Syz/Jc/sAAAr0AMntVEap808='
);

export function deriveLegacyTonWalletAddress(format: string, publicKey: Buffer): Address | undefined {
  const workchain = 0;
  if (format === 'v4r1') {
    const data = beginCell()
      .storeUint(0, 32) // seqno
      .storeUint(698983191, 32) // default wallet ID
      .storeBuffer(publicKey)
      .storeBit(0) // empty plugins dictionary
      .endCell();
    return contractAddress(workchain, { code: WALLET_V4R1_CODE, data });
  }

  return LEGACY_WALLET_CONTRACTS.get(format)?.create({ workchain, publicKey }).address;
}
