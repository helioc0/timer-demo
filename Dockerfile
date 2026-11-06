FROM node:22-alpine
WORKDIR /app
COPY package.json server.js state.js index.html script.js style.css ./
ENV PORT=3000
EXPOSE 3000
USER node
CMD ["node", "server.js"]
