#!/bin/bash
# Push the referee (server/ + every game's engine) to the personal Oracle box and restart it. Tables survive (saved to /var/lib/table-ref).
set -e
cd "$(dirname "$0")/.."
HOST=ubuntu@129.225.69.137; KEY=~/.ssh/oracle_free
rsync -az -e "ssh -i $KEY" --include='*/' --include='*.js' --exclude='server/node_modules/***' --exclude='server/data/***' \
  --exclude='*/test/***' --exclude='*' --prune-empty-dirs ./ $HOST:/opt/table-ref/site/
ssh -i $KEY $HOST 'cd /opt/table-ref/site/server && npm install --silent --omit=dev && sudo systemctl restart table-ref && sleep 2 && curl -s localhost:8787/health'
echo; curl -s https://129-225-69-137.sslip.io/health; echo
