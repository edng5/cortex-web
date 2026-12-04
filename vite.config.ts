import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite';

/** Online Rod Rage's WebSocket in development. (In production the server is picked up by src/hooks.server.ts.) */
const rodRageSocket: Plugin = {
	name: 'rod-rage-socket',
	configureServer(server) {
		server.httpServer?.on('upgrade', async (req, socket, head) => {
			if (req.url?.split('?')[0] !== '/ws/foosball') return;
			try {
				const { handleUpgrade } = await server.ssrLoadModule('/src/lib/server/foosball/socket.ts');
				handleUpgrade(req, socket, head);
			} catch (err) {
				server.config.logger.error(`[rodrage] ${err}`);
				socket.destroy();
			}
		});
	}
};

export default defineConfig({
	plugins: [sveltekit(), rodRageSocket],
	ssr: {
		// Native ONNX runtime — never bundle it.
		external: ['@huggingface/transformers', 'onnxruntime-node']
	}
});
