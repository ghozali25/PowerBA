FROM rust:1.99.1-bookworm AS build
WORKDIR /src
COPY dashcraft-src/ ./
RUN cargo build --release -p dashcraft-cli --locked
FROM python:3.12-slim
WORKDIR /app
COPY --from=build /src/target/release/dashcraft /usr/local/bin/dashcraft
COPY pbix-viewer/powerba-engine/server.py pbix-viewer/powerba-engine/index.html ./
COPY pbix-viewer/designs.html pbix-viewer/visuals.html ./
COPY pbix-viewer/js ./js
COPY pbix-viewer/css ./css
COPY pbix-viewer/powerba-logo.png ./
ENV POWERBA_ENGINE_BIN=/usr/local/bin/dashcraft PORT=8791
EXPOSE 8791
CMD ["python3","server.py"]
