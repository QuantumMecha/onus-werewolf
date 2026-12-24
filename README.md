# ONUS Werewolf

One Night Ultimate Simultaneous Werewolf — a real-time browser game. Everybody does their night action at the same time without seeing what happened. The server then plays the actions out one after another in the official wake order, and in the morning each player sees their own results. 44 roles from the base game, Daybreak, Alien and the bonus packs, for 3 to 12 players. Built with Next.js 15, Socket.io 4, TypeScript, and Tailwind CSS. No database; all state lives in memory for the lifetime of the server process.

Play it at https://onus-werewolf.onrender.com

**Two cards each.** The host can deal everybody two cards instead of one, with four cards in the center instead of three. These are house rules:

- Each card does its own night action, and the left one goes first. "Your card" in a role's text means the spot that role was dealt to.
- At the end, your most dangerous card decides your team: a werewolf first, then an alien, then a Tanner and the other loners. Your other card then stops counting. If both are village, both powers count.
- A shield covers one card. An artifact is for the whole player.
- The Village Idiot moves the left cards and the right cards separately.

**No scrolling.** During a game everything fits on one screen, on any phone and either way up. Long lists are split into pages.

## Requirements

- Node.js 22+
- npm 10+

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

**Client-side** — open browser DevTools. Socket.io messages are visible in the Network tab under the WebSocket connection (`ws://localhost:3000/socket.io/...`).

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
- `tests/unit/roles.test.ts`: the role list, and which decks are allowed
- `tests/unit/resolver.test.ts`: what every role does at night, and in what order
- `tests/unit/winConditions.test.ts`: vote counting and who wins
- `tests/unit/gameStore.test.ts`: rooms, dealing, phases, and what each player is allowed to know
- `tests/unit/layout.test.ts`: no cards on top of each other, for every number of players and size of phone
- `tests/unit/fuzz.test.ts`: thousands of random games, checking that no card is ever lost or doubled
- `tests/integration/socket.test.ts`: full games over real sockets, with reconnects and kicks

### E2E tests (Playwright)

```bash
npm run test:e2e
```

Playwright spins up the dev server automatically, then runs tests in Chromium (desktop) and Pixel 7 (mobile viewport). Requires the Playwright browser binaries:

```bash
npx playwright install --with-deps chromium
```

**What's covered:**
- `tests/e2e/lobby.spec.ts`: joining, picking cards, kicking, coming back after closing the page
- `tests/e2e/full-game.spec.ts`: a complete 4-player game, from the lobby to the next game
- `tests/e2e/fit.spec.ts`: games with 3 to 12 players, checking that every screen fits on 9 sizes of phone, tablet and computer

To try a game by yourself, open `/dev`, on the live site or at [http://localhost:3000/dev](http://localhost:3000/dev) after `npm run dev`. It shows three players side by side, in a room of their own.

### Run everything

```bash
npm run test:all
```

Runs Vitest then Playwright in sequence. This is what CI runs.

---

## Deploy

The app runs on Render's free plan. After pushing to `main`, start a deploy from the Render dashboard. Pushes only deploy by themselves once Render is connected to GitHub.

- Build: `npm ci --include=dev && npm run build`
- Start: `npm start`
- Health check: `/api/health`

It falls asleep after 15 quiet minutes and takes up to a minute to wake. A restart or redeploy ends any game in progress, because rooms only live in memory. Don't run more than one instance, or they won't share rooms.

## Deploy to AWS (old way, switched off)

The GitHub workflow is disabled, so pushing does not deploy to AWS.

The app ran on a single EC2 t2.micro instance (AWS Free Tier) behind Nginx. PM2 keeps the process alive. **Single instance is required** — all game state is in-memory, so multiple instances would not share rooms.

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
    index.tsx                # Homepage: name, new game, join
    lobby/[code].tsx         # The game itself; picks a screen for each phase
    dev.tsx                  # Three players on one page, for testing
  server/
    socket.ts                # Socket.io events and countdowns
    store/
      types.ts               # Shared TypeScript types
      gameStore.ts           # Rooms in memory, and every change to them
    game/
      roles.ts               # The 44 roles, artifacts and deck rules
      places.ts              # Names for the spots on the table, with one or two cards each
      actions.ts             # What each role may pick (used by server and browser)
      resolver.ts            # Plays out the night in wake order
      winConditions.ts       # Vote counting and who wins
  components/
    Table.tsx, Card.tsx      # The table, and cards that slide and flip
    Pages.tsx                # A list that turns pages instead of scrolling
    Sky.tsx                  # The background, which follows the game
    lobby/                   # Players and deck picker
    game/                    # One screen per phase
  hooks/
    useSession.ts            # Name and player id, kept in localStorage
    useGame.tsx              # Connection and game state
    useFit.ts                # Makes things a bit smaller when they don't fit
  lib/                       # Where the cards go, and small helpers
public/icons.svg             # Role pictures
tests/
  unit/                      # Pure logic tests (no sockets)
  integration/               # Full socket.io flows (no browser)
  e2e/                       # Playwright browser tests
infra/                       # Terraform: EC2, security group, Elastic IP
```

---

## Credits

Role pictures are from [game-icons.net](https://game-icons.net), under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Fonts are Grenze Gotisch and Alegreya Sans, under the SIL Open Font License.
