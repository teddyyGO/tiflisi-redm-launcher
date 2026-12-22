# Runs as a normal user with one writable folder, /data. See "Crash reports" in the README.
FROM node:22-alpine
WORKDIR /app
COPY server.js ./
RUN mkdir /data && chown node:node /data
USER node
ENV DATA_DIR=/data
EXPOSE 8080
CMD ["node", "server.js"]
