# Deployment Guide

1. Cloudflare Pages 생성
2. GitHub repo 연결
3. Framework: Next.js (Static Export)
4. Build command: npx next build
5. Output directory: out
6. Node.js version: `.node-version`의 `22.16.0`

## next.config.ts
export default {
  output: 'export'
}
