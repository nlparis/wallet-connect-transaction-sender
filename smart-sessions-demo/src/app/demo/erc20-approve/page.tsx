"use client";

import React from "react";
import { createAppKit } from "@reown/appkit/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import {
  base,
  baseSepolia,
  defineChain,
  mainnet,
  type AppKitNetwork,
} from "@reown/appkit/networks";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { Toaster } from "@/components/ui/sonner";
import { ConstantsUtil } from "@/utils/ConstantsUtil";
import Erc20Approve from "@/components/Erc20ApproveComponents/Erc20Approve";

const queryClient = new QueryClient();

const customFoundryChainId = Number(
  process.env["NEXT_PUBLIC_FOUNDRY_CHAIN_ID"] ?? "",
);
const customFoundryRpcUrl = process.env["NEXT_PUBLIC_FOUNDRY_RPC_URL"];
const customFoundryName =
  process.env["NEXT_PUBLIC_FOUNDRY_CHAIN_NAME"] ?? "Foundry Local";

const customFoundryNetwork =
  Number.isInteger(customFoundryChainId) &&
  customFoundryChainId > 0 &&
  customFoundryRpcUrl
    ? (defineChain({
        id: customFoundryChainId,
        caipNetworkId: `eip155:${customFoundryChainId}`,
        chainNamespace: "eip155",
        name: customFoundryName,
        nativeCurrency: {
          name: "Ether",
          symbol: "ETH",
          decimals: 18,
        },
        rpcUrls: {
          default: { http: [customFoundryRpcUrl] },
          public: { http: [customFoundryRpcUrl] },
        },
      }) as AppKitNetwork)
    : undefined;

const networks = [
  mainnet,
  base,
  baseSepolia,
  ...(customFoundryNetwork ? [customFoundryNetwork] : []),
] as [AppKitNetwork, ...AppKitNetwork[]];

const wagmiAdapter = new WagmiAdapter({
  ssr: true,
  networks,
  projectId: ConstantsUtil.ProjectId,
});

createAppKit({
  adapters: [wagmiAdapter],
  networks,
  defaultNetwork: customFoundryNetwork ?? baseSepolia,
  projectId: ConstantsUtil.ProjectId,
  features: {
    analytics: true,
    email: true,
    socials: [],
    emailShowWallets: false,
  },
  themeMode: "light",
  termsConditionsUrl: "https://reown.com/terms-of-service",
  privacyPolicyUrl: "https://reown.com/privacy-policy",
});

export default function Erc20ApprovePage() {
  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <Erc20Approve />
        <Toaster expand={true} />
      </QueryClientProvider>
    </WagmiProvider>
  );
}
