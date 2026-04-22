import { createServer } from "node:http";

const port = Number(process.env.PORT ?? 3051);

const server = createServer((request, response) => {
  // Keep a tiny local server available for client-side integrations.
  if (request.url === "/health") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ status: "ok", port }));
    return;
  }

  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(
    JSON.stringify({
      message: "Smart Sessions demo server is running",
      port,
    }),
  );
});

server.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
