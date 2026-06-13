#!/bin/bash
# Run ONCE after terraform apply to clone the repo and start the app on EC2.
set -e

EC2_IP=$(terraform -chdir=infra output -raw instance_ip)
KEY=~/.ssh/onuswerewolf.pem

if [ -z "$EC2_IP" ]; then
  echo "Could not get EC2 IP. Run: terraform -chdir=infra apply"
  exit 1
fi

echo "Server IP: $EC2_IP"
echo "Waiting 90s for EC2 bootstrap (user_data.sh) to finish..."
sleep 90

echo "Connecting to $EC2_IP..."
ssh -i "$KEY" -o StrictHostKeyChecking=no ec2-user@"$EC2_IP" << 'REMOTE'
  set -e

  # Clone the repo (replace with your actual repo URL)
  REPO_URL="${REPO_URL:-https://github.com/YOUR_USERNAME/onuswerewolf.git}"
  if [ ! -d ~/onuswerewolf ]; then
    git clone "$REPO_URL" ~/onuswerewolf
  fi

  cd ~/onuswerewolf
  npm ci --omit=dev
  npm run build

  # Install nginx config
  sudo cp nginx.conf /etc/nginx/conf.d/onuswerewolf.conf
  sudo nginx -t
  sudo systemctl reload nginx

  # Start with PM2
  pm2 start ecosystem.config.cjs --env production
  pm2 save

  echo "App started!"
REMOTE

echo ""
echo "Setup complete!"
echo "  App URL:    http://$EC2_IP"
echo "  Health:     curl http://$EC2_IP/api/health"
echo "  SSH:        ssh -i $KEY ec2-user@$EC2_IP"
