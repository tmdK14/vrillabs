FROM node:20-alpine

# git is only needed if any npm dep installs from a GitHub URL
RUN apk add --no-cache git

WORKDIR /app

COPY package*.json ./

# Install production deps only.
# GITHUB_PAT is optional — only needed for private GitHub-hosted npm packages.
ARG GITHUB_PAT=""
RUN if [ -n "$GITHUB_PAT" ]; then \
      git config --global url."https://${GITHUB_PAT}@github.com/".insteadOf "https://github.com/"; \
    fi && \
    npm install --omit=dev && \
    git config --global --unset-all url."https://github.com/".insteadOf 2>/dev/null || true

COPY . .

EXPOSE 4000

CMD ["node", "src/app.js"]
