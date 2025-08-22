FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./

# install all dependencies (including dev dependencies)
RUN npm ci

# copy source code
COPY . .

# production stage
FROM node:20-alpine AS production

# install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# set working directory
WORKDIR /app

# create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S auth -u 1001

# copy package files
COPY package*.json ./

# install only production dependencies
RUN npm ci --only=production && npm cache clean --force

# copy application code from builder stage
COPY --from=builder --chown=auth:nodejs /app .

# set ownership to nodejs user
RUN chown -R auth:nodejs /app
USER auth

# health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/verify-jwt', (res) => { process.exit(res.statusCode === 200 || res.statusCode === 401 ? 0 : 1) }).on('error', () => process.exit(1))"

# start the application with dumb-init for proper signal handling
CMD ["dumb-init", "npm", "start"]
