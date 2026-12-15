# Image for the frontend: the built site served by nginx, which forwards /api to the backend.
# The API types are generated from ../api/openapi.yaml, which is given as a separate build context:
#   docker build --build-context api=api -t resande-kungar-frontend frontend
# The base images exist for both amd64 (the server) and arm64 (Apple Silicon).

# The build stage runs on the build machine's own platform: the built site is the same for every
# platform, so only the nginx stage below is built per platform
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /source/frontend
# Dependencies first, so that they are cached as long as package-lock.json is unchanged
COPY package.json package-lock.json ./
RUN npm ci
COPY --from=api openapi.yaml /source/api/openapi.yaml
COPY . .
# Generates the API types, type checks and builds to dist/
RUN npm run build

FROM nginx:1.29-alpine
# The official nginx image fills in environment variables in templates/*.template at start
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /source/frontend/dist /usr/share/nginx/html
# Where nginx forwards /api. In Docker Compose the backend is reachable by its service name.
ENV BACKEND_URL=http://backend:8080
EXPOSE 80
