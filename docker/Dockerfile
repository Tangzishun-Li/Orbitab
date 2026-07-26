FROM node:20-slim

# Chromium + CJK fonts for Puppeteer screenshots + content fetch
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-noto-cjk \
    fonts-noto-color-emoji \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev

COPY server.js local-proxy.js ./

# Persistent data directory
RUN mkdir -p /data/screenshots /data/content /data/rss
VOLUME ["/data"]

ENV PORT=3721
ENV DATA_DIR=/data
ENV CHECK_TIMEOUT=12000
ENV CONCURRENCY=3
ENV SCREENSHOT_TTL=604800000
ENV CONTENT_TTL=2592000000

# Optional: LLM config for AI summarization
ENV LLM_API_URL=
ENV LLM_API_KEY=
ENV LLM_MODEL=gpt-4o-mini

# Create non-root user and set permissions
RUN groupadd -r appuser && useradd -r -g appuser -d /app -s /sbin/nologin appuser \
    && chown -R appuser:appuser /app /data

USER appuser

EXPOSE 3721

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3721/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "server.js"]