"use client";

import React from "react";
import { useAppKitAccount } from "@reown/appkit/react";
import { useAccount, useWaitForTransactionReceipt } from "wagmi";
import { encodeFunctionData, maxUint256, toHex, zeroAddress } from "viem";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { erc20ApproveAbi } from "@/utils/Erc20ApproveAbi";

type Eip1193Provider = {
  request: (args: {
    method: string;
    params?: unknown[] | Record<string, unknown>;
  }) => Promise<unknown>;
  chainId?: string | number;
  session?: {
    topic?: string;
    namespaces?: Record<
      string,
      { accounts?: string[]; chains?: string[]; methods?: string[] }
    >;
  };
  client?: {
    request?: (args: {
      topic: string;
      chainId: string;
      request: {
        method: string;
        params: unknown[];
      };
    }) => Promise<unknown>;
    session?: {
      get: (topic: string) => unknown;
    };
  };
};

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function normalizeChainIdToHex(chainId: string | number): `0x${string}` {
  if (typeof chainId === "string") {
    if (chainId.startsWith("0x")) {
      return chainId as `0x${string}`;
    }
    const parsed = Number.parseInt(chainId, 10);
    return toHex(parsed);
  }

  return toHex(chainId);
}

export default function Erc20Approve() {
  const { address, status } = useAppKitAccount();
  const { connector } = useAccount();
  const [tokenAddress, setTokenAddress] = React.useState("");
  const [networkIdInput, setNetworkIdInput] = React.useState("");
  const [submittedHash, setSubmittedHash] = React.useState<`0x${string}`>();
  const [isSending, setIsSending] = React.useState(false);

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash: submittedHash,
  });

  React.useEffect(() => {
    if (isSuccess && submittedHash) {
      toast.success("Approve transaction confirmed", {
        description: submittedHash,
      });
    }
  }, [isSuccess, submittedHash]);

  const sendTokenTransaction = async (action: "approve" | "transfer") => {
    const requestId = `wc-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    const logDebug = (payload: Record<string, unknown>) => {
      console.log("[walletconnect-debug]", payload);
      void fetch("/api/debug/walletconnect-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    };

    if (!address) {
      logDebug({ requestId, phase: "guard_failed", reason: "missing_address" });
      toast.error("Connect a wallet first");
      return;
    }
    if (connector?.id && !connector.id.toLowerCase().includes("walletconnect")) {
      logDebug({
        requestId,
        phase: "guard_failed",
        reason: "connector_not_walletconnect",
        connectorId: connector.id,
      });
      toast.error("Connect through WalletConnect (QR) before approving");
      return;
    }

    if (!tokenAddress.trim()) {
      logDebug({
        requestId,
        phase: "guard_failed",
        reason: "missing_token_address",
      });
      toast.error("Token contract address is required");
      return;
    }

    try {
      setIsSending(true);
      logDebug({
        requestId,
        phase: "before_provider_resolution",
        connectorId: connector?.id ?? "unknown",
        connectorName: connector?.name ?? "unknown",
      });
      const rpcProvider = (await connector?.getProvider()) as
        | Eip1193Provider
        | undefined;
      if (!rpcProvider) {
        logDebug({
          requestId,
          phase: "provider_resolution_failed",
          reason: "connector.getProvider returned undefined",
        });
        toast.error("Wallet provider is not available yet");
        return;
      }
      const providerSession = rpcProvider.session;
      const eip155Session = providerSession?.namespaces?.eip155;
      logDebug({
        requestId,
        phase: "provider_resolved",
        providerSource: "connector.getProvider",
        providerHasRequest: typeof rpcProvider.request === "function",
        providerConstructor:
          (rpcProvider as unknown as { constructor?: { name?: string } })
            ?.constructor?.name ?? "unknown",
        sessionTopic: providerSession?.topic ?? "none",
        sessionChains: eip155Session?.chains ?? [],
        sessionAccounts: eip155Session?.accounts ?? [],
        sessionMethods: eip155Session?.methods ?? [],
      });
      // useAppKitAccount exposes address as string; cast after existence check for viem ABI typing.
      const spenderAddress = address as `0x${string}`;
      const customNetworkId = networkIdInput.trim()
        ? Number(networkIdInput.trim())
        : undefined;
      const walletChainIdHex = (await rpcProvider.request({
        method: "eth_chainId",
      })) as string | number;
      const targetChainIdHex: `0x${string}` =
        customNetworkId !== undefined && Number.isFinite(customNetworkId)
          ? toHex(customNetworkId)
          : normalizeChainIdToHex(walletChainIdHex);
      const normalizedFromAddress = spenderAddress.toLowerCase();
      const sessionAccounts = eip155Session?.accounts ?? [];
      const fromInSessionAccounts = sessionAccounts.some((account) => {
        const parts = account.split(":");
        const sessionAddress = parts[parts.length - 1]?.toLowerCase();
        return sessionAddress === normalizedFromAddress;
      });
      logDebug({
        requestId,
        phase: "preflight",
        connectedAddress: spenderAddress,
        walletChainIdHex,
        targetChainIdHex,
        customNetworkId:
          customNetworkId !== undefined && Number.isFinite(customNetworkId)
            ? customNetworkId
            : null,
        fromInSessionAccounts,
      });

      // Blind mode: try switching to any numeric chain ID the user entered,
      // but never block sending the transaction if the switch fails.
      if (customNetworkId !== undefined && Number.isFinite(customNetworkId)) {
        try {
          logDebug({
            requestId,
            phase: "switch_chain_dispatch",
            method: "wallet_switchEthereumChain",
            params: [{ chainId: toHex(customNetworkId) }],
          });
          await rpcProvider.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: toHex(customNetworkId) }],
          });
          logDebug({
            requestId,
            phase: "switch_chain_success",
            chainId: toHex(customNetworkId),
          });
        } catch {
          logDebug({
            requestId,
            phase: "switch_chain_error_swallowed",
            chainId: toHex(customNetworkId),
          });
          // Intentionally swallow switch failures to keep approve flow permissive.
        }
      }

      const randomTransferValue = BigInt(
        Math.floor(Math.random() * 1_000_000) + 1,
      );
      const data = encodeFunctionData({
        abi: erc20ApproveAbi,
        functionName: action,
        args:
          action === "approve"
            ? [spenderAddress, maxUint256]
            : [zeroAddress, randomTransferValue],
      });
      const transactionPayload = {
        from: spenderAddress,
        to: tokenAddress.trim(),
        chainId: targetChainIdHex,
        data,
      };
      const targetChainIdNumber = Number.parseInt(
        targetChainIdHex.replace("0x", ""),
        16,
      );
      const targetChainCaipId = `eip155:${targetChainIdNumber}`;
      logDebug({
        requestId,
        phase: "before_send",
        method: "eth_sendTransaction",
        params: [transactionPayload],
        expectedTransport: "walletconnect_connector_provider",
        action,
      });

      const sessionTopic = providerSession?.topic;
      const hasDirectWalletConnectRequest =
        typeof rpcProvider.client?.request === "function" &&
        typeof sessionTopic === "string" &&
        sessionTopic.length > 0;
      const sendTransactionPromise = hasDirectWalletConnectRequest
        ? rpcProvider.client!.request!({
            topic: sessionTopic!,
            chainId: targetChainCaipId,
            request: {
              method: "eth_sendTransaction",
              params: [transactionPayload],
            },
          })
        : rpcProvider.request({
            method: "eth_sendTransaction",
            params: [transactionPayload],
          });
      logDebug({
        requestId,
        phase: "dispatch_transport_selected",
        transport: hasDirectWalletConnectRequest
          ? "walletconnect_client_request"
          : "provider_request",
        sessionTopic: sessionTopic ?? "none",
        chainId: targetChainCaipId,
      });
      const txHash = (await Promise.race([
        sendTransactionPromise,
        new Promise((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error(
                  "eth_sendTransaction timed out waiting for WalletConnect response",
                ),
              ),
            30000,
          ),
        ),
      ])) as `0x${string}`;

      setSubmittedHash(txHash);
      logDebug({
        requestId,
        phase: "after_send",
        txHash,
        action,
      });
      toast(
        `${action === "approve" ? "Approve" : "Transfer"} transaction submitted`,
        {
        description: txHash,
        },
      );
    } catch (requestError) {
      logDebug({
        requestId,
        phase: "send_error",
        message: toErrorMessage(requestError),
        error: requestError,
        action,
      });
      toast.error(
        `${action === "approve" ? "Approve" : "Transfer"} transaction failed`,
        {
        description:
          requestError instanceof Error
            ? requestError.message
            : "Failed to send approve transaction",
        },
      );
    } finally {
      setIsSending(false);
    }
  };

  const onApprove = async () => {
    await sendTokenTransaction("approve");
  };

  const onTransfer = async () => {
    await sendTokenTransaction("transfer");
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-gray-100 dark:bg-gray-900">
      <div className="w-full max-w-lg">
        <Card>
          <CardHeader className="space-y-2">
            <CardTitle>ERC20 Actions</CardTitle>
            <CardDescription>
              Enter a token contract and send either <code>approve</code> or{" "}
              <code>transfer</code> from the connected wallet.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex w-full items-center justify-center">
              <w3m-button />
            </div>
            <div className="space-y-2">
              <Label htmlFor="token-address">Token contract address</Label>
              <Input
                id="token-address"
                placeholder="0x..."
                value={tokenAddress}
                onChange={(event) => setTokenAddress(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="network-id">Network id (optional)</Label>
              <Input
                id="network-id"
                placeholder="e.g. 1, 8453, 31337"
                value={networkIdInput}
                onChange={(event) => setNetworkIdInput(event.target.value)}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Approve uses your wallet as spender. Transfer uses the zero
              address as recipient with a random value. If Network id is empty,
              wallet chain is used.
            </p>
            {submittedHash && (
              <p className="text-xs break-all text-muted-foreground">
                Last tx: {submittedHash}
              </p>
            )}
          </CardContent>
          <CardFooter>
            <div className="w-full space-y-2">
              <Button
                className="w-full"
                onClick={onApprove}
                disabled={
                  status !== "connected" ||
                  isSending ||
                  isConfirming ||
                  !tokenAddress.trim()
                }
              >
                {isSending || isConfirming ? "Sending..." : "Approve Token"}
              </Button>
              <Button
                className="w-full"
                variant="secondary"
                onClick={onTransfer}
                disabled={
                  status !== "connected" ||
                  isSending ||
                  isConfirming ||
                  !tokenAddress.trim()
                }
              >
                {isSending || isConfirming ? "Sending..." : "Transfer Token"}
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
