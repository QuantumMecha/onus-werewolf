#!/bin/bash
set -e

echo "=================================================="
echo "  ONUS Werewolf Deploy"
echo "=================================================="

# 1. Run unit + integration tests
echo ""
echo "--- Running tests ---"
npm test || { echo "Tests failed. Aborting deploy."; exit 1; }

# 2. Run E2E tests (comment out if slow; unit tests are the gate)
echo ""
echo "--- Running E2E tests ---"
npm run test:e2e || { echo "E2E tests failed. Aborting deploy."; exit 1; }

# 3. Get EC2 IP from Terraform
echo ""
echo "--- Getting server IP ---"
EC2_IP=$(terraform -chdir=infra output -raw instance_ip 2>/dev/null)
if [ -z "$EC2_IP" ]; then
  echo "Could not get EC2 IP from Terraform. Run: terraform -chdir=infra apply"
  exit 1
fi
echo "Deploying to $EC2_IP..."

# 4. Deploy to EC2
ssh -i ~/.ssh/onuswerewolf.pem -o StrictHostKeyChecking=no ec2-user@"$EC2_IP" << 'REMOTE'
  set -e
  cd ~/onuswerewolf
  git pull origin main
  npm ci --omit=dev
  npm run build
  pm2 reload ecosystem.config.cjs --env production
  pm2 save
REMOTE

echo ""
echo "=================================================="
echo "  Deploy complete!"
echo "  App: http://$EC2_IP"
echo "  Health: http://$EC2_IP/api/health"
echo "=================================================="
