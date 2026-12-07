// VITE_MOCK_REALTIME=true : positions et alertes simulées dans le navigateur, sans WebSocket.
export const MODE_SIMULE = import.meta.env.VITE_MOCK_REALTIME === 'true'
