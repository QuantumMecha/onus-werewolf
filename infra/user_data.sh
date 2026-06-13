#!/bin/bash
set -e

# Install Node.js 22
curl -fsSL https://rpm.nodesource.com/setup_22.x | bash -
dnf install -y nodejs git nginx

# Install global Node tools
npm install -g pm2 tsx

# Enable PM2 startup on boot for ec2-user
env PATH=$PATH:/usr/bin pm2 startup systemd -u ec2-user --hp /home/ec2-user

# Enable and start nginx
systemctl enable nginx
systemctl start nginx
