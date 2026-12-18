FROM node:24-bookworm-slim
WORKDIR /opt/genovate
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY kit ./kit
COPY scripts/genovate.mjs scripts/jobs.mjs scripts/studio.mjs ./scripts/
COPY trial13 ./trial13
COPY examples ./examples
COPY references ./references
COPY SKILL.md THIRD-PARTY.txt THIRD_PARTY_NOTICES.md ./
USER node
ENTRYPOINT ["node","scripts/genovate.mjs"]
CMD ["doctor","--json"]
