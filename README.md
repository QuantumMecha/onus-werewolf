# ONUS Werewolf

One Night Ultimate Simultaneous Werewolf — a real-time browser game. Players join a lobby, submit night actions simultaneously, then discuss and vote to eliminate a player. Built with Next.js 15, Socket.io 4, TypeScript, and Tailwind CSS. No database; all state lives in memory for the lifetime of the server process.

## Requirements

- Node.js 22+
- npm 10+

For deployment: AWS CLI, Terraform CLI, an SSH key pair.

---

## Build

```bash
npm install
npm run build
```

`npm run build` runs the Next.js production compiler. Output goes to `.next/`. TypeScript is checked as part of the build. To type-check without building:

```bash
npx tsc --noEmit
```

---

## Run

**Development** (hot reload via `tsx`):

```bash
npm run dev
```

Opens at [http://localhost:3000](http://localhost:3000). The custom server (`server.ts`) wraps Next.js with Socket.io on the same port.

**Production** (after `npm run build`):

```bash
npm start
```

Set `PORT` to override the default port 3000:

```bash
PORT=8080 npm start
```

**Health check** — confirms the server is up and shows live room count:

```bash
curl http://localhost:3000/api/health
# {"status":"ok","rooms":0}
```

---

## Debug

**Socket.io event tracing** — Socket.io emits debug logs when the `DEBUG` environment variable is set:

```bash
DEBUG=socket.io* npm run dev
```

**Inspect server state at runtime** — the health endpoint reports active room count. For deeper inspection, add a temporary `console.log` in `src/server/store/gameStore.ts` or `src/server/socket.ts` and restart the dev server.

**Client-side** — open browser DevTools. The `useSocket` hook logs connection errors to the console. Socket.io messages are visible in the Network tab under the WebSocket connection (`ws://localhost:3000/socket.io/...`).

**VS Code launch config** — create `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Dev server",
      "runtimeExecutable": "npx",
      "runtimeArgs": ["tsx", "server.ts"],
      "env": { "NODE_ENV": "development" },
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

---

## Test

### Unit and integration tests (Vitest)

```bash
npm test
```

Runs all tests under `tests/unit/` and `tests/integration/` once and exits. No browser, no dev server needed. Takes ~4 seconds.

```bash
npm run test:watch
```

Vitest in watch mode — reruns affected tests on file save.

**What's covered:**
- `tests/unit/resolver.test.ts` — all 23 role action handlers (32 tests)
- `tests/unit/winConditions.test.ts` — vote tallying, elimination, all win/loss scenarios (15 tests)
- `tests/unit/gameStore.test.ts` — room lifecycle, card dealing, serialization (20 tests)
- `tests/integration/socket.test.ts` — full game flows over real sockets: lobby → night → day → vote → result, kick, Doppelganger two-step, reset, vote gating (8 tests)

### E2E tests (Playwright)

```bash
npm run test:e2e
```

Playwright spins up the dev server automatically, then runs tests in Chromium (desktop) and Pixel 7 (mobile viewport). Requires the Playwright browser binaries:

```bash
npx playwright install --with-deps chromium
```

**What's covered:**
- `tests/e2e/homepage.spec.ts` — name input, start/join/rejoin navigation
- `tests/e2e/lobby.spec.ts` — player list, kick, role selector, start game gating
- `tests/e2e/full-game.spec.ts` — complete 3-player game from lobby to result screen

### Run everything

```bash
npm run test:all
```

Runs Vitest then Playwright in sequence. This is what CI runs.

---

## Deploy

The app runs on a single EC2 t2.micro instance (AWS Free Tier) behind Nginx. PM2 keeps the process alive. **Single instance is required** — all game state is in-memory, so multiple instances would not share rooms.

### First-time setup

**1. Generate an SSH key pair** (skip if you have one):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/onuswerewolf
```

**2. Configure Terraform variables:**

```bash
cp infra/terraform.tfvars.example infra/terraform.tfvars
```

Edit `infra/terraform.tfvars` with your AWS region, AMI ID, and SSH public key path. The default AMI (`ami-0c02fb55956c7d316`) is Amazon Linux 2023 in `us-east-1`. Find the correct AMI for other regions in the AWS console under EC2 → AMIs.

**3. Provision infrastructure:**

```bash
terraform -chdir=infra init
terraform -chdir=infra apply
```

This creates an EC2 instance, security group (ports 22/80/443), and Elastic IP. The public IP is printed in the output.

**4. Add GitHub secrets** (for CI/CD):
- `EC2_HOST` — the Elastic IP from step 3
- `EC2_SSH_KEY` — contents of `~/.ssh/onuswerewolf` (the private key)

**5. Bootstrap the server** (run once after `terraform apply`):

```bash
npm run setup:server
```

This SSHs into the instance, clones the repo, runs `npm ci && npm run build`, configures Nginx, and starts the app under PM2. The `user_data.sh` script (runs automatically on first EC2 boot) installs Node 22, Nginx, PM2, and `tsx` — wait ~90 seconds after `terraform apply` before running setup.

**6. Verify:**

```bash
curl http://<EC2_IP>/api/health
```

### Ongoing deployments

**From your local machine:**

```bash
npm run deploy
```

Runs all tests first. If they pass, SSHs into EC2, pulls the latest commit, rebuilds, and reloads PM2 with zero downtime.

**Via GitHub Actions (push to `main`):**

```bash
git push origin main
```

The workflow in `.github/workflows/deploy.yml` runs `npm test` and Playwright E2E, then deploys to EC2 on success.

### PM2 commands (run on the EC2 instance)

```bash
pm2 status                    # show process status
pm2 logs onuswerewolf         # tail application logs
pm2 reload ecosystem.config.cjs --env production   # zero-downtime reload
pm2 restart onuswerewolf      # hard restart
```

SSH into the instance:

```bash
ssh -i ~/.ssh/onuswerewolf ec2-user@<EC2_IP>
```

---

## Project structure

```
server.ts                    # Entry point: Next.js + Socket.io on one port
src/
  pages/
    index.tsx                # Homepage: name input, start/join/rejoin
    lobby/[code].tsx         # All game phases in a single route
  server/
    socket.ts                # All Socket.io event handlers
    store/
      types.ts               # Shared TypeScript types
      gameStore.ts           # In-memory Map<string, GameRoom> + mutations
    game/
      roles.ts               # 23 role definitions
      resolver.ts            # Night action resolution engine (pure function)
      winConditions.ts       # Vote tallying + win/loss evaluation
  components/
    lobby/                   # PlayerList, RoleSelector
    game/                    # NightPhase, NightResult, DayPhase, VotePhase, ResultPhase
      actions/               # One component per role action
  hooks/
    useSession.ts            # localStorage UUID with daily expiry
    useSocket.ts             # Socket.io client state management
tests/
  unit/                      # Pure logic tests (no sockets)
  integration/               # Full socket.io flows (no browser)
  e2e/                       # Playwright browser tests
infra/                       # Terraform: EC2, security group, Elastic IP
```
