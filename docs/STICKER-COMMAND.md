# Comando !sticker - Documentación

## Descripción
El comando `!sticker` convierte imágenes, GIFs, videos y documentos en stickers para WhatsApp usando la librería `ws-sticker-maker`.

## Uso

### Básico
```
!sticker
```
Debe usarse junto con o en respuesta a contenido multimedia.

### Con opciones
```
!sticker [opciones]
```

## Tipos de archivos soportados

- **Imágenes**: JPG, PNG, WEBP
- **Videos**: MP4, AVI, MOV (se convierten en stickers animados)
- **GIFs**: Se convierten en stickers animados
- **Documentos**: Con contenido visual válido

## Opciones disponibles

### Tipos de sticker
- `!sticker` - Tipo por defecto (sin recorte)
- `!sticker cropped` - Sticker recortado (cuadrado)
- `!sticker full` - Sticker completo con fondo
- `!sticker circle` - Sticker con forma circular

### Personalización
- `!sticker author:TuNombre` - Cambia el autor del sticker
- `!sticker #ffffff` - Establece color de fondo (solo para tipo 'full')

### Combinaciones
```
!sticker full author:MiBot #ff0000
!sticker cropped
!sticker circle
```

## Formas de uso

### 1. Imagen/video con comando
Envía una imagen, GIF o video junto con el comando:
```
[Imagen adjunta] !sticker
```

### 2. Respuesta a mensaje multimedia
Responde a un mensaje que contenga multimedia:
```
!sticker
```

### 3. Con opciones
```
[Imagen adjunta] !sticker cropped author:MiBot
```

## Ejemplos

### Sticker normal de imagen
```
[Imagen] !sticker
```
Crea un sticker normal sin recortes.

### Sticker circular
```
[Imagen] !sticker circle
```
Crea un sticker con forma circular.

### Sticker animado de GIF con autor personalizado
```
[GIF] !sticker author:MiBot
```
Convierte un GIF en sticker animado con autor personalizado.

### Sticker con fondo
```
[Imagen] !sticker full #00ff00
```
Crea un sticker completo con fondo verde.

## Limitaciones

### Tamaño de archivo
- **Imágenes**: Recomendado menos de 1MB
- **Videos/GIFs**: Se optimizan automáticamente para reducir tamaño
  - Calidad: 15 (vs 80 para imágenes)
  - FPS: 8 (vs 10 estándar)

### Tipos no soportados
- Archivos de audio
- Documentos sin contenido visual
- Archivos corruptos

## Configuración automática

### Para imágenes
- **Autor**: "Kurisu Bot"
- **Pack**: "Kurisu Stickers"
- **Calidad**: 80
- **Tipo**: Normal (sin recorte)

### Para videos/GIFs
- **Autor**: "Kurisu Bot"
- **Pack**: "Kurisu Stickers"
- **Calidad**: 15 (optimizada)
- **FPS**: 8 (optimizada)
- **Tipo**: Normal (sin recorte)

## Mensajes de error

### Sin archivo multimedia
```
❌ No se encontró ningún archivo multimedia.

📋 Uso del comando:
• Envía una imagen, GIF, video o documento junto con !sticker
• O responde a un mensaje multimedia con !sticker

💡 Tipos de archivo soportados: Imágenes, GIFs, videos, documentos
```

### Tipo no soportado
```
❌ Tipo de archivo no soportado: [tipo]

📋 Tipos soportados:
• Imágenes (jpg, png, webp)
• GIFs
• Videos (mp4, avi, mov)
• Documentos con imágenes
```

### Error de descarga
```
❌ Error al descargar el archivo multimedia. Intenta nuevamente.
```

### Error de creación
```
❌ Error al crear el sticker. Verifica que el archivo sea válido.

💡 Tip: Algunos archivos muy grandes o corruptos pueden causar errores.
```

## Implementación técnica

### Dependencias
- `ws-sticker-maker`: Para creación de stickers
- `@whiskeysockets/baileys`: Para manejo de multimedia de WhatsApp

### Flujo de procesamiento
1. **Detección**: Se detecta el comando junto con contenido multimedia
2. **Validación**: Se verifica el tipo de archivo
3. **Descarga**: Se descarga el contenido multimedia
4. **Procesamiento**: Se crea el sticker con `ws-sticker-maker`
5. **Envío**: Se envía el sticker como respuesta

### Manejo de mensajes citados
El comando también funciona respondiendo a mensajes multimedia:
- Se busca el mensaje original citado
- Se extrae el contenido multimedia del mensaje citado
- Se procesa igual que un mensaje directo

## Notas técnicas

### Optimización automática
- Los videos/GIFs se optimizan automáticamente para cumplir con las limitaciones de WhatsApp
- Se reduce la calidad y FPS para mantener el tamaño del archivo bajo control
- Los stickers no pueden exceder ciertos límites de tamaño en WhatsApp

### Tipos de sticker (StickerTypes)
- **DEFAULT**: Mantiene proporciones originales
- **CROPPED**: Recorta para hacer cuadrado
- **FULL**: Ajusta sin deformar, puede agregar fondo
- **CIRCLE**: Recorta en forma circular