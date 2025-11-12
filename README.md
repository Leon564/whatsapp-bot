# Kurisu WhatsApp Bot - Multi-Session

Bot de WhatsApp desarrollado con NestJS y Baileys que soporta múltiples sesiones simultáneas, comandos internos y almacenamiento en MongoDB.

## 🚀 Características

- **Multi-sesión**: Maneja múltiples conexiones de WhatsApp simultáneamente
- **Almacenamiento MongoDB**: Credenciales y estados de sesión persistentes en MongoDB
- **API REST**: Endpoints para gestionar sesiones
- **Sistema de comandos**: Comandos internos sin dependencias externas
- **Autenticación QR**: Generación y escaneo de códigos QR para vinculación
- **Reconexión automática**: Reestablecimiento automático de conexiones
- **Restauración al inicio**: Las sesiones activas se restauran automáticamente al reiniciar la aplicación
- **Escalabilidad**: Sin dependencia de archivos locales, perfecto para despliegues distribuidos

## 📋 Requisitos

- Node.js 18+
- MongoDB 4.4+
- NPM o Yarn

## 🛠️ Instalación

1. **Clonar el repositorio**:
   ```bash
   git clone <tu-repositorio>
   cd kurisu-multidevice
   ```

2. **Instalar dependencias**:
   ```bash
   npm install
   ```

3. **Configurar variables de entorno**:
   ```bash
   cp .env.example .env
   ```
   
   Edita el archivo `.env`:
   ```env
   # Environment Configuration
   NODE_ENV=development
   
   # MongoDB Configuration
   MONGODB_URI=mongodb://localhost:27017/kurisu-whatsapp-bot
   
   # Bot Configuration
   COMMAND_PREFIX=!
   
   # Server Configuration
   PORT=3000
   ```

4. **Iniciar MongoDB** (asegúrate de que esté ejecutándose)

5. **Compilar el proyecto**:
   ```bash
   npm run build
   ```

## 🏃 Uso

### Desarrollo
```bash
npm run start:dev
```

### Producción
```bash
npm run start:prod
```

### Debug
```bash
npm run start:debug
```

## 📡 API Endpoints

### Información general
- `GET /api/v1/` - Información del bot
- `GET /api/v1/health` - Estado del servicio

### Gestión de sesiones
- `POST /api/v1/sessions` - Crear nueva sesión
- `GET /api/v1/sessions` - Listar todas las sesiones
- `GET /api/v1/sessions/:id` - Obtener sesión específica
- `GET /api/v1/sessions/:id/auth-stats` - Obtener estadísticas de autenticación
- `DELETE /api/v1/sessions/:id` - Eliminar sesión completamente
- `DELETE /api/v1/sessions/:id/auth` - Eliminar solo datos de autenticación
- `PATCH /api/v1/sessions/:id/pause` - Pausar sesión
- `PATCH /api/v1/sessions/:id/resume` - Reanudar sesión

### Crear nueva sesión
```bash
curl -X POST http://localhost:3000/api/v1/sessions \\
  -H "Content-Type: application/json" \\
  -d '{"sessionId": "session1"}'
```

**Respuesta:**
```json
{
  "qr": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...",
  "sessionId": "session1",
  "status": "connecting"
}
```

## 💬 Comandos disponibles

### !hola
Comando de saludo que responde con un mensaje personalizado.

**Uso:** `!hola`

**Respuesta:** Saludo personalizado con información del bot.

### !sticker
Convierte imágenes, GIFs, videos y documentos en stickers para WhatsApp.

**Uso:** 
- `!sticker` - Junto con una imagen/video/GIF
- `!sticker cropped` - Sticker recortado cuadrado
- `!sticker circle` - Sticker circular
- `!sticker full #ffffff` - Sticker completo con fondo
- `!sticker author:MiBot` - Con autor personalizado

**Tipos de archivo soportados:**
- Imágenes (JPG, PNG, WEBP)
- Videos (MP4, AVI, MOV) - se convierten en stickers animados
- GIFs - se convierten en stickers animados
- Documentos con contenido visual

**También funciona respondiendo a mensajes multimedia**

📋 Para más detalles consulta: [Documentación del comando sticker](docs/STICKER-COMMAND.md)

## � Estructura del proyecto

```
src/
├── commands/           # Sistema de comandos
│   ├── command.interface.ts
│   ├── command.service.ts
│   ├── command.module.ts
│   └── hello.command.ts
├── config/             # Configuración
│   ├── app-config.service.ts
│   └── app-config.module.ts
├── database/           # Base de datos y autenticación
│   ├── database.module.ts
│   ├── session.schema.ts
│   ├── auth-key.schema.ts
│   ├── auth-cred.schema.ts
│   └── auth.service.ts
├── sessions/           # API de sesiones
│   ├── session.controller.ts
│   ├── session.dto.ts
│   └── session.module.ts
├── whatsapp/           # Servicio de WhatsApp
│   ├── whatsapp.service.ts
│   └── whatsapp.module.ts
├── app.controller.ts
├── app.module.ts
├── app.service.ts
└── main.ts
```

## 🔧 Configuración avanzada

### Variables de entorno

| Variable | Descripción | Valor por defecto |
|----------|-------------|------------------|
| `NODE_ENV` | Entorno de ejecución | `development` |
| `MONGODB_URI` | URI de conexión MongoDB | `mongodb://localhost:27017/kurisu-whatsapp-bot` |
| `COMMAND_PREFIX` | Prefijo para comandos | `!` |
| `PORT` | Puerto del servidor | `3000` |

### Estructura de autenticación en MongoDB

Cada sesión almacena su autenticación en dos colecciones:

**auth_creds** (Credenciales principales):
```typescript
{
  sessionId: string;        // ID único de la sesión
  credentials: any;         // Credenciales de autenticación serializadas
  createdAt: Date;         // Fecha de creación
  updatedAt: Date;         // Fecha de actualización
}
```

**auth_keys** (Claves de Signal Protocol):
```typescript
{
  sessionId: string;        // ID de la sesión
  keyId: string;           // Identificador de la clave
  keyData: any;            // Datos de la clave serializados
  createdAt: Date;         // Fecha de creación
  updatedAt: Date;         // Fecha de actualización
}
```

**sessions** (Metadata de sesión):
```typescript
{
  sessionId: string;        // ID único de la sesión
  status: SessionStatus;    // Estado: connecting, connected, paused, disconnected
  phoneNumber: string;      // Número de teléfono vinculado
  lastActivity: Date;       // Última actividad
  metadata: any;           // Metadatos adicionales
  createdAt: Date;         // Fecha de creación
  updatedAt: Date;         // Fecha de actualización
}
```

## 📱 Flujo de vinculación

1. **Crear sesión**: `POST /api/v1/sessions`
2. **Obtener QR**: El endpoint devuelve el código QR
3. **Escanear QR**: Usar WhatsApp para escanear
4. **Verificar conexión**: La sesión cambiará a estado "connected"
5. **Usar bot**: Enviar comandos con el prefijo configurado
6. **Persistencia**: Al reiniciar la aplicación, las sesiones conectadas se restauran automáticamente

## � Gestión de sesiones automática

### Restauración al inicio
- Al reiniciar la aplicación, todas las sesiones con estado `connected` o `connecting` se restauran automáticamente
- Se verifica que tengan credenciales válidas antes de intentar la reconexión  
- Las sesiones se restauran de forma secuencial para evitar sobrecarga del servidor de WhatsApp
- Si una sesión falla al restaurarse, se marca automáticamente como `disconnected`

### Estados de sesión
- `connecting`: Sesión en proceso de conexión
- `connected`: Sesión activa y funcional
- `paused`: Sesión pausada manualmente
- `disconnected`: Sesión desconectada o con error
- `error`: Error crítico en la sesión

## �🛡️ Seguridad y escalabilidad

- **Credenciales cifradas**: Todas las credenciales y claves se almacenan de forma segura en MongoDB
- **Sin archivos locales**: No se crean archivos temporales, perfecto para contenedores y despliegues distribuidos
- **Signal Protocol**: Implementación completa del protocolo de seguridad de WhatsApp
- **Gestión de claves**: Manejo automático de claves de sesión según las especificaciones de Baileys
- **Logs detallados**: Auditoría completa para debugging y monitoreo

## 🔍 Logs y debugging

Los logs se muestran en consola con diferentes niveles:
- **LOG**: Información general
- **WARN**: Advertencias
- **ERROR**: Errores críticos

## 🤝 Contribuir

1. Fork el proyecto
2. Crea tu rama de feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo la licencia MIT. Ver `LICENSE` para más detalles.

## ⚡ Comandos útiles

```bash
# Desarrollo con auto-reload
npm run start:dev

# Compilar para producción
npm run build

# Formatear código
npm run format

# Ver todas las sesiones activas
curl http://localhost:3000/api/v1/sessions

# Ver logs en tiempo real
npm run start:dev | grep "WhatsApp"
```

## 🐛 Solución de problemas

### Error de conexión MongoDB
```bash
# Verificar que MongoDB esté ejecutándose
mongosh --eval "db.adminCommand('ismaster')"
```

### Sesión no conecta
1. Verificar que el QR se escaneó correctamente
2. Revisar logs para errores de conexión
3. Comprobar estadísticas de autenticación: `GET /api/v1/sessions/:id/auth-stats`
4. Limpiar datos de autenticación corruptos: `DELETE /api/v1/sessions/:id/auth`
5. Recrear la sesión si es necesario

### Errores de serialización de datos
Si ves errores como "ERR_INVALID_ARG_TYPE" o problemas con Buffer/Object:
```bash
# Limpiar datos de autenticación de la sesión problemática
curl -X DELETE http://localhost:3000/api/v1/sessions/SESION_ID/auth

# Crear una nueva sesión
curl -X POST http://localhost:3000/api/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{"sessionId": "nueva-sesion"}'
```

### Puerto ocupado
```bash
# Cambiar puerto en .env
PORT=3001
```

## 📞 Soporte

Si tienes problemas o preguntas:

1. Revisa los logs de la aplicación
2. Verifica la configuración de `.env`
3. Asegúrate de que MongoDB esté funcionando
4. Crea un issue en el repositorio

---

**Desarrollado con ❤️ usando NestJS y Baileys**