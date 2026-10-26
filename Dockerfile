# ServiceFlow UI (Angular 21) - multi-stage build.
# Stage 1 builds the production bundle with npm; stage 2 serves it with nginx.
# Served behind the edge proxy at http://localhost/ (no published port of its own).

FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN rm -rf node_modules/.angular node_modules/.cache 2>/dev/null; npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ethiopiaone-serviceflow-ui/browser /usr/share/nginx/html
EXPOSE 80
