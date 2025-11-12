# WebSocket Documentation - Kurisu WhatsApp Bot

## Overview
Este sistema proporciona notificaciones en tiempo real para sesiones de WhatsApp usando Socket.IO. Permite al frontend recibir actualizaciones inmediatas sobre el estado de las sesiones, códigos QR, conexiones y métricas.

## Conexión WebSocket

### Endpoint
```
ws://localhost:3000/whatsapp
```

### Bibliotecas de Cliente
```bash
# Para JavaScript/Node.js
npm install socket.io-client

# Para Python
pip install python-socketio

# Para otros lenguajes, consulta la documentación de Socket.IO
```

## Eventos del Cliente (Frontend → Servidor)

### 1. Suscribirse a una Sesión Específica
```javascript
socket.emit('subscribe-session', { sessionId: 'session_123' });
```

### 2. Desuscribirse de una Sesión
```javascript
socket.emit('unsubscribe-session', { sessionId: 'session_123' });
```

### 3. Obtener Estado de Todas las Sesiones
```javascript
socket.emit('get-all-sessions');
```

## Eventos del Servidor (Servidor → Frontend)

### 1. Cambio de Estado de Sesión
**Evento:** `session-status-change`
```javascript
socket.on('session-status-change', (data) => {
  console.log('Session status changed:', data);
});
```

**Estructura del evento:**
```typescript
{
  sessionId: string;
  status: 'connecting' | 'connected' | 'disconnected' | 'paused' | 'error' | 'qr-ready';
  timestamp: Date;
  phoneNumber?: string;
  userData?: any;
  qrCode?: string;
  error?: string;
  connectionTime?: number; // tiempo en segundos desde que se conectó
}
```

### 2. Código QR Generado
**Evento:** `session-status-change` con `status: 'qr-ready'`
```javascript
socket.on('session-status-change', (data) => {
  if (data.status === 'qr-ready') {
    // data.qrCode contiene el string del QR para generar la imagen
    displayQRCode(data.qrCode);
  }
});
```

### 3. Estado de Sesión Específica
**Evento:** `session-status`
```javascript
socket.on('session-status', (sessionData) => {
  console.log('Session update:', sessionData);
});
```

### 4. Estado de Todas las Sesiones
**Evento:** `all-sessions-status`
```javascript
socket.on('all-sessions-status', (sessionsArray) => {
  console.log('All sessions:', sessionsArray);
});
```

### 5. Métricas en Tiempo Real
**Evento:** `sessions-metrics` (enviado cada 5 segundos)
```javascript
socket.on('sessions-metrics', (metricsArray) => {
  metricsArray.forEach(session => {
    console.log(`Session ${session.sessionId}:`, {
      status: session.status,
      connectionDuration: session.connectionDuration, // segundos
      messageCount: session.messageCount,
      lastActivity: session.lastActivity
    });
  });
});
```

## Estados de Sesión

| Estado | Descripción |
|--------|-------------|
| `connecting` | La sesión está intentando conectarse |
| `qr-ready` | El código QR está listo para ser escaneado |
| `connected` | La sesión está conectada y activa |
| `disconnected` | La sesión se ha desconectado |
| `paused` | La sesión está pausada |
| `error` | Ha ocurrido un error en la sesión |

## Ejemplo de Implementación Frontend

### React + Socket.IO
```jsx
import { useEffect, useState } from 'react';
import io from 'socket.io-client';

function WhatsAppMonitor() {
  const [socket, setSocket] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [qrCode, setQrCode] = useState(null);

  useEffect(() => {
    // Conectar a WebSocket
    const newSocket = io('ws://localhost:3000/whatsapp');
    setSocket(newSocket);

    // Escuchar cambios de estado
    newSocket.on('session-status-change', (data) => {
      console.log('Session status changed:', data);
      
      if (data.status === 'qr-ready') {
        setQrCode(data.qrCode);
      } else if (data.status === 'connected') {
        setQrCode(null);
        alert(`Sesión ${data.sessionId} conectada!`);
      } else if (data.status === 'error') {
        alert(`Error en sesión ${data.sessionId}: ${data.error}`);
      }
    });

    // Escuchar métricas
    newSocket.on('sessions-metrics', (metrics) => {
      setSessions(metrics);
    });

    // Obtener estado inicial
    newSocket.emit('get-all-sessions');

    return () => newSocket.close();
  }, []);

  const subscribeToSession = (sessionId) => {
    socket.emit('subscribe-session', { sessionId });
  };

  return (
    <div>
      <h1>WhatsApp Sessions Monitor</h1>
      
      {qrCode && (
        <div>
          <h2>Scan QR Code:</h2>
          <QRCodeDisplay value={qrCode} />
        </div>
      )}

      <div>
        <h2>Active Sessions:</h2>
        {sessions.map(session => (
          <div key={session.sessionId}>
            <h3>{session.sessionId}</h3>
            <p>Status: {session.status}</p>
            <p>Phone: {session.phoneNumber}</p>
            <p>Connected for: {session.connectionDuration}s</p>
            <p>Messages: {session.messageCount}</p>
            <button onClick={() => subscribeToSession(session.sessionId)}>
              Subscribe
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Vanilla JavaScript
```javascript
// Conectar
const socket = io('ws://localhost:3000/whatsapp');

// Manejar código QR
socket.on('session-status-change', (data) => {
  if (data.status === 'qr-ready') {
    // Generar QR usando alguna biblioteca como qrcode-generator
    const qr = new QRCode(document.getElementById('qr-container'), data.qrCode);
  } else if (data.status === 'connected') {
    document.getElementById('qr-container').innerHTML = '';
    showNotification(`Sesión ${data.sessionId} conectada`);
  }
});

// Manejar métricas
socket.on('sessions-metrics', (metrics) => {
  updateSessionsTable(metrics);
});

// Suscribirse a una sesión
function subscribeToSession(sessionId) {
  socket.emit('subscribe-session', { sessionId });
}

// Obtener todas las sesiones
socket.emit('get-all-sessions');
```

## API REST Adicional

Además de WebSocket, también están disponibles endpoints REST:

### Obtener Métricas de Todas las Sesiones
```
GET /websocket/sessions/metrics
```

### Obtener Métricas de Sesión Específica
```
GET /websocket/sessions/{sessionId}/metrics
```

### Obtener Estado del WebSocket
```
GET /websocket/status
```

## Consideraciones de Desarrollo

1. **Reconexión Automática**: Implementa lógica de reconexión en caso de pérdida de conexión
2. **Manejo de Errores**: Siempre maneja los eventos de error
3. **Limpieza**: Desconecta el socket cuando el componente se desmonte
4. **Suscripciones**: Usa suscripciones específicas para sesiones para reducir tráfico
5. **Rate Limiting**: Las métricas se envían cada 5 segundos para evitar spam

## Eventos de Flujo Típico

1. Usuario crea nueva sesión → `connecting`
2. Se genera QR → `qr-ready` (incluye qrCode)
3. Usuario escanea QR → `connecting`
4. WhatsApp autentica → `connected`
5. Durante uso normal → métricas actualizadas cada 5s
6. Si hay error → `error`
7. Si se desconecta → `disconnected`

Este sistema te permite crear interfaces de usuario reactivas que muestran el estado en tiempo real de todas las sesiones de WhatsApp del bot.