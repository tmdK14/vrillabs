FROM node:20-alpine

# git is required to install npm packages from GitHub
RUN apk add --no-cache git

WORKDIR /app

COPY package*.json ./

# GITHUB_PAT is a build arg — set it in Railway as a build variable
ARG GITHUB_PAT
RUN git config --global url."https://${GITHUB_PAT}@github.com/".insteadOf "https://github.com/" && \
    npm install --omit=dev && \
    git config --global --unset url."https://${GITHUB_PAT}@github.com/".insteadOf || true

COPY . .

EXPOSE 4000

CMD ["node", "src/app.js"]
