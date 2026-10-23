# ============================================================
# 阿米巴经营数字助手 — Dockerfile（Bun 1.4 运行时）
# 多阶段构建：编译 TypeScript → 生产镜像
# ============================================================

# ---------- 阶段一：构建 ----------
FROM oven/bun:1.4-alpine AS build
WORKDIR /app

# 先复制依赖清单，利用 Docker 层缓存
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# 复制源码并编译（bun 镜像中无 node 二进制，直接用 bunx/bun 执行构建步骤）
COPY tsconfig.json ./
COPY src/ ./src/
COPY scripts/ ./scripts/
COPY public/ ./public/
RUN bunx tsc && bun scripts/build.js

# ---------- 阶段二：生产 ----------
FROM oven/bun:1.4-alpine AS production
WORKDIR /app

# 只安装生产依赖
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# 从构建阶段复制编译产物和静态文件
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public

# 环境变量默认值（敏感值通过 CloudBase 控制台注入）
ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["bun", "dist/server.js"]
