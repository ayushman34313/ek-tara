const { createApp } = require('../src/server');

let cachedHandler = null;

function getHandler() {
  if (!cachedHandler) {
    const app = createApp({ serverless: true });
    cachedHandler = app.handleRequest;
  }
  return cachedHandler;
}

module.exports = async (req, res) => {
  const handler = getHandler();
  return handler(req, res);
};
