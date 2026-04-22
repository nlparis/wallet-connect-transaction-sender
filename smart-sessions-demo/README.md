# Smart Sessions ERC20 Demo

This app is trimmed to a single WalletConnect flow for ERC20 transactions:

- `approve(address,uint256)`
- `transfer(address,uint256)` (zero-address target + random value)

## Run locally

Run the UI:

```bash
yarn dev
```

Run the local debug server in another terminal:

```bash
yarn dev:server
```

UI runs on [http://localhost:3050](http://localhost:3050) and server runs on [http://localhost:3051](http://localhost:3051).

## Environment

Copy env template and set your Reown project id:

```bash
cp .env.example .env.local
```

Required:

```bash
NEXT_PUBLIC_PROJECT_ID=<your_project_id>
```

Optional Foundry local chain:

```bash
NEXT_PUBLIC_FOUNDRY_CHAIN_ID=31337
NEXT_PUBLIC_FOUNDRY_RPC_URL=http://127.0.0.1:8545
NEXT_PUBLIC_FOUNDRY_CHAIN_NAME=Foundry Local
```
