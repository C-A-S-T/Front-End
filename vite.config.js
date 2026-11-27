import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND = 'https://cast-server.duckdns.org';

export default defineConfig({
  plugins: [react()],
  server: {
    // 개발 중에는 /api 요청을 Vite가 백엔드로 대신 전달합니다.
    // 브라우저 입장에선 같은 주소로 보내는 것이라, 5173·5174·IP 어떤 주소로 열어도 CORS에 막히지 않습니다.
    proxy: {
      '/api': {
        target: BACKEND,
        changeOrigin: true,
        secure: true,
        // 백엔드는 허용 목록에 없는 Origin(예: localhost:5174)을 거절하므로 전달할 때 빼 줍니다.
        configure: proxy => proxy.on('proxyReq', req => req.removeHeader('origin')),
      },
    },
  },
});
